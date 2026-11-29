package aruba

import (
	"strings"
	"testing"
	"time"
)

func TestCompareAndBuildSwitchClock(t *testing.T) {
	loc := time.FixedZone("WIB", 7*3600)
	pcNow := time.Date(2026, time.November, 29, 12, 30, 0, 0, loc)

	// 1. Switch clock in sync
	okSt := CompareSwitchClock("Sun Nov 29 12:30:15 WIB 2026", nil, pcNow)
	if !okSt.Parsed || !okSt.InSync || okSt.Warning != "" {
		t.Fatalf("expected synced clock, got: %+v", okSt)
	}

	// 2. Switch still on UTC (7 hours behind wall-clock -> schedule would fire 7 hours late!)
	utcSt := CompareSwitchClock("Sun Nov 29 05:30:00 UTC 2026", nil, pcNow)
	if !utcSt.Parsed || utcSt.InSync || !strings.Contains(utcSt.Warning, "Timezone") {
		t.Fatalf("expected timezone drift warning for UTC switch, got: %+v", utcSt)
	}

	// 3. Switch on wrong date/year (e.g. unconfigured 2020 clock)
	badYr := CompareSwitchClock("Wed Jan 01 00:04:12 2020", nil, pcNow)
	if !badYr.Parsed || badYr.InSync || !strings.Contains(badYr.Warning, "Tanggal/Hari") {
		t.Fatalf("expected wrong date/weekday warning, got: %+v", badYr)
	}

	// 4. Clock sync commands for AOS-CX and AOS-S
	cxCmds, err := BuildClockSyncCommands(FamilyAOSCX, ClockSyncRequest{NTPServer: "10.0.0.254", Save: true}, pcNow)
	if err != nil {
		t.Fatalf("BuildClockSyncCommands CX failed: %v", err)
	}
	cxJoined := strings.Join(cxCmds, "\n")
	if !strings.Contains(cxJoined, "clock timezone Asia/Jakarta") || !strings.Contains(cxJoined, "clock datetime 2026-11-29 12:30:00") || !strings.Contains(cxJoined, "ntp server 10.0.0.254") {
		t.Fatalf("unexpected CX clock sync commands:\n%s", cxJoined)
	}

	sCmds, err := BuildClockSyncCommands(FamilyAOSS, ClockSyncRequest{Save: true}, pcNow)
	if err != nil {
		t.Fatalf("BuildClockSyncCommands AOS-S failed: %v", err)
	}
	sJoined := strings.Join(sCmds, "\n")
	if !strings.Contains(sJoined, "time timezone 420") || !strings.Contains(sJoined, "time 12:30:00 11/29/2026") {
		t.Fatalf("unexpected AOS-S clock sync commands:\n%s", sJoined)
	}
}

func TestPoEScheduleBuildAndParseRoundTrip(t *testing.T) {
	// Custom multi-day overnight schedule (Saturday & Sunday, 18:00 -> 02:00 next day!)
	sched := PoESchedule{
		Name:       "Ibadah Weekend",
		Ports:      []string{"1/1/1", "1/1/2", "1/1/3"},
		ActionMode: "window",
		OnTime:     "18:00",
		OffTime:    "02:00",
		Recurrence: "weekly",
		Days:       []int{6}, // Saturday (6) -> CX day 7; overnight OFF shifts to Sunday (0) -> CX day 1!
	}
	cxCmds, err := BuildPoEScheduleCommands(FamilyAOSCX, sched, true)
	if err != nil {
		t.Fatalf("BuildPoEScheduleCommands CX failed: %v", err)
	}
	cxCfg := strings.Join(cxCmds, "\n")
	if !strings.Contains(cxCfg, "trigger on 18:00 weekly 7") || !strings.Contains(cxCfg, "trigger on 02:00 weekly 1") {
		t.Fatalf("expected Saturday (7) ON and overnight Sunday (1) OFF in CX commands:\n%s", cxCfg)
	}

	// Simulate AOS-CX running-config format (indented blocks without configure terminal/exit)
	simCXRunning := `job ms_poe_ibadah_weekend_on
    desc Ibadah Weekend [ON] ports=1/1/1-1/1/3
    10 cli config
    20 cli interface 1/1/1
    30 cli power-over-ethernet
    40 cli interface 1/1/2
    50 cli power-over-ethernet
    60 cli end
schedule ms_poe_ibadah_weekend_on
    desc Ibadah Weekend ports=1/1/1-1/1/3
    10 job ms_poe_ibadah_weekend_on
    trigger on 07:00 weekly 1,7
job ms_poe_ibadah_weekend_off
    desc Ibadah Weekend [OFF] ports=1/1/1-1/1/3
    10 cli config
    20 cli interface 1/1/1
    30 cli no power-over-ethernet
    40 cli interface 1/1/2
    50 cli no power-over-ethernet
    60 cli end
schedule ms_poe_ibadah_weekend_off
    desc Ibadah Weekend ports=1/1/1-1/1/3
    10 job ms_poe_ibadah_weekend_off
    trigger on 17:00 weekly 1,7
`
	parsedCX := ParsePoESchedules(FamilyAOSCX, simCXRunning)
	if len(parsedCX) != 1 || parsedCX[0].ActionMode != "window" || parsedCX[0].OnTime != "07:00" || parsedCX[0].OffTime != "17:00" || len(parsedCX[0].Days) != 2 {
		t.Fatalf("unexpected parsed CX schedules: %+v", parsedCX)
	}

	// AOS-S build & round-trip parse
	sSched := PoESchedule{
		Name:       "Sabtu Kantor",
		Ports:      []string{"1", "2", "3", "4"},
		ActionMode: "window",
		OnTime:     "08:00",
		OffTime:    "16:30",
		Recurrence: "weekly",
		Days:       []int{2, 6}, // Selasa & Sabtu
	}
	sCmds, err := BuildPoEScheduleCommands(FamilyAOSS, sSched, true)
	if err != nil {
		t.Fatalf("BuildPoEScheduleCommands AOS-S failed: %v", err)
	}
	sCfg := strings.Join(sCmds, "\n")
	if !strings.Contains(sCfg, `job ms_poe_sabtu_kantor_on at 08:00 on tue,sat config-save "interface 1-4 power-over-ethernet"`) {
		t.Fatalf("unexpected AOS-S ON job:\n%s", sCfg)
	}
	parsedS := ParsePoESchedules(FamilyAOSS, sCfg)
	if len(parsedS) != 1 || parsedS[0].OnTime != "08:00" || parsedS[0].OffTime != "16:30" || len(parsedS[0].Days) != 2 {
		t.Fatalf("unexpected parsed AOS-S schedules: %+v", parsedS)
	}
}
