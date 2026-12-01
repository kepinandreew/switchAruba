package core

import (
	"context"
	"errors"
	"net"
	"strings"
	"testing"
	"time"

	"myswitch/internal/aruba"
	"myswitch/internal/sshx"
	"myswitch/internal/store"
)

func TestParsePing(t *testing.T) {
	cases := []struct {
		name, out string
		err       error
		ms        int
		ok        bool
	}{
		{"mac", "64 bytes from 10.0.0.1: icmp_seq=0 ttl=64 time=12.6 ms\n", nil, 13, true},
		{"linux sub-ms", "64 bytes from 10.0.0.1: icmp_seq=1 ttl=64 time=0.412 ms", nil, 0, true},
		{"windows", "Reply from 10.0.0.1: bytes=32 time=7ms TTL=64", nil, 7, true},
		{"windows fast", "Reply from 10.0.0.1: bytes=32 time<1ms TTL=64", nil, 1, true},
		{"windows german", "Antwort von 10.0.0.1: Bytes=32 Zeit=21ms TTL=63", nil, 21, true},
		// Windows exits 0 when a router answers "unreachable"
		{"windows unreachable", "Reply from 10.0.0.254: Destination host unreachable.", nil, 0, false},
		{"timeout", "Request timeout for icmp_seq 0", errors.New("exit status 2"), 0, false},
	}
	for _, c := range cases {
		ms, err := parsePing(c.out, c.err, 99)
		if (err == nil) != c.ok || (c.ok && ms != c.ms) {
			t.Errorf("%s: got %d %v", c.name, ms, err)
		}
	}
	if _, err := parsePing("ping: cannot resolve sw1: Unknown host", errors.New("exit status 68"), 0); err == nil || err.Error() != "unknown host" {
		t.Errorf("unknown host: %v", err)
	}
}

func newCheckManager(t *testing.T, method string) (*Manager, *store.Store, store.Switch) {
	t.Helper()
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	set := st.Settings()
	set.CheckMethod = method
	if err := st.SaveSettings(set); err != nil {
		t.Fatal(err)
	}
	sw, _ := st.SaveSwitch(store.Switch{Host: "10.9.9.1", Port: 22})
	m := New(st, nil)
	m.ctx = context.Background()
	return m, st, sw
}

func TestCheckOffMakesNoConnections(t *testing.T) {
	pinged := 0
	defer func(f func(context.Context, string, time.Duration) (int, error)) { icmpPing = f }(icmpPing)
	icmpPing = func(context.Context, string, time.Duration) (int, error) { pinged++; return 1, nil }

	m, _, sw := newCheckManager(t, store.CheckOff)
	m.pingAll()
	m.ping(sw)
	if st := m.stat(sw.ID); st.Checked || pinged != 0 {
		t.Fatalf("checks off still checked: %+v pinged=%d", st, pinged)
	}
	// a read that can't reach the switch marks it offline
	m.readReach(sw.ID, &net.OpError{Op: "dial", Err: errors.New("i/o timeout")})
	if st := m.stat(sw.ID); !st.Checked || st.Online {
		t.Fatalf("after failed read: %+v", st)
	}
	// a wrong password still means the switch is there
	m.readReach(sw.ID, errors.New("ssh: handshake failed: ssh: unable to authenticate"))
	if st := m.stat(sw.ID); !st.Online {
		t.Fatalf("auth failure should count as online: %+v", st)
	}
	m.readReach(sw.ID, sshx.ErrHostKeyMismatch)
	if !m.stat(sw.ID).Online {
		t.Fatal("host key change should count as online")
	}
}

func TestCheckPingUsesICMP(t *testing.T) {
	var host string
	defer func(f func(context.Context, string, time.Duration) (int, error)) { icmpPing = f }(icmpPing)
	icmpPing = func(_ context.Context, h string, _ time.Duration) (int, error) { host = h; return 4, nil }

	m, _, sw := newCheckManager(t, store.CheckPing)
	m.ping(sw)
	st := m.stat(sw.ID)
	if host != "10.9.9.1" || !st.Online || st.LatencyMs != 4 {
		t.Fatalf("ping check: host=%q %+v", host, st)
	}
	// reads don't override the background check when it's on
	m.readReach(sw.ID, &net.OpError{Op: "dial", Err: errors.New("refused")})
	if !m.stat(sw.ID).Online {
		t.Fatal("read changed status while checks are on")
	}
}

func TestCheckMethodSetting(t *testing.T) {
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if got := st.Settings().CheckMethod; got != store.CheckPort {
		t.Fatalf("default: %q", got)
	}
	set := st.Settings()
	set.CheckMethod = "bogus"
	st.SaveSettings(set)
	if got := st.Settings().CheckMethod; got != store.CheckPort {
		t.Fatalf("unknown value kept: %q", got)
	}
	// the choice survives a restart
	dir := st.Dir()
	set.CheckMethod = store.CheckOff
	st.SaveSettings(set)
	st2, err := store.Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got := st2.Settings().CheckMethod; got != store.CheckOff {
		t.Fatalf("reload: %q", got)
	}
}

func TestDuplicateQuerierAndStaticGroupIssues(t *testing.T) {
	sw1 := store.Switch{ID: "sw1", Name: "Core-AV", Host: "10.0.0.1", Port: 22}
	sw2 := store.Switch{ID: "sw2", Name: "Access-MM-1", Host: "10.0.0.2", Port: 22}
	st := &Status{Checked: true, Online: true}
	now := time.Now()

	snap1 := &aruba.Snapshot{
		Family:      aruba.FamilyAOSCX,
		CollectedAt: now,
		VLANs: []aruba.VLAN{
			{ID: 30, Name: "VLAN30", Description: "Multimedia", Untagged: []string{"1/1/1"}, IGMPConfigKnown: true, IGMPSnooping: true, IGMPQuerier: true, IGMPStaticGroups: []string{"239.255.1.10"}},
			{ID: 31, Name: "VLAN31", Description: "Sound", Untagged: []string{"1/1/2"}, IGMPConfigKnown: true, IGMPSnooping: true, IGMPQuerier: true, IGMPStaticGroups: []string{"239.255.255.255"}},
		},
	}
	snap2 := &aruba.Snapshot{
		Family:      aruba.FamilyAOSS,
		CollectedAt: now,
		VLANs: []aruba.VLAN{
			{ID: 30, Name: "VLAN30", Tagged: []string{"25"}, IGMPConfigKnown: true, IGMPSnooping: true, IGMPQuerier: true},
			{ID: 31, Name: "VLAN31", Description: "Sound", Untagged: []string{"5"}, IGMPConfigKnown: true, IGMPSnooping: false},
		},
	}

	iss1 := evaluate(sw1, st, snap1, store.Settings{})
	foundStatic := false
	for _, x := range iss1 {
		if x.Category == "Multicast" && strings.Contains(x.Title, "239.255.255.255") {
			t.Fatalf("standard AES67 SAP group 239.255.255.255 should not trigger a warning, got %+v", x)
		}
		if x.Category == "Multicast" && strings.Contains(x.Title, "IGMP static-group") && strings.Contains(x.Title, "239.255.1.10") {
			foundStatic = true
		}
	}
	if !foundStatic {
		t.Fatalf("expected IGMP static-group warning on sw1, got %+v", iss1)
	}

	iss2 := evaluate(sw2, st, snap2, store.Settings{})
	foundOff := false
	for _, x := range iss2 {
		if x.Category == "Multicast" && strings.Contains(x.Title, "IGMP snooping disabled") {
			foundOff = true
		}
	}
	if !foundOff {
		t.Fatalf("expected IGMP snooping disabled warning via Description 'Sound' on sw2, got %+v", iss2)
	}

	netIss := networkIssues(
		map[string]*aruba.Snapshot{"sw1": snap1, "sw2": snap2},
		map[string]string{"sw1": "Core-AV", "sw2": "Access-MM-1"},
		Topology{Edges: []Edge{{From: "sw1", To: "sw2", FromPort: "1/1/24", ToPort: "25"}}},
	)
	foundDupQ := false
	for _, x := range netIss {
		if x.Category == "Multicast" && strings.Contains(x.Title, "Multiple IGMP queriers (2)") {
			foundDupQ = true
		}
	}
	if !foundDupQ {
		t.Fatalf("expected Multiple IGMP queriers warning across L2 domain, got %+v", netIss)
	}
}
