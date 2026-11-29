package aruba

import (
	"context"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

// SwitchClockStatus compares the switch's live wall-clock date/time/weekday
// against this computer's local time so scheduled PoE jobs never fire at the
// wrong hour or on the wrong day.
type SwitchClockStatus struct {
	Raw            string   `json:"raw"`
	SwitchTimeStr  string   `json:"switchTimeStr"`
	SwitchWeekday  string   `json:"switchWeekday"`
	SwitchTimezone string   `json:"switchTimezone"`
	PCTimeStr      string   `json:"pcTimeStr"`
	PCWeekday      string   `json:"pcWeekday"`
	PCTimezone     string   `json:"pcTimezone"`
	PCOffsetMin    int      `json:"pcOffsetMin"`
	SuggestedTZ    string   `json:"suggestedTz"` // IANA TZ for AOS-CX (e.g. "Asia/Jakarta")
	DriftSeconds   int      `json:"driftSeconds"`
	InSync         bool     `json:"inSync"` // true when wall-clock date+time is within 120 seconds of PC local time
	Parsed         bool     `json:"parsed"`
	NTPServers     []string `json:"ntpServers,omitempty"`
	Warning        string   `json:"warning,omitempty"`
}

// ClockSyncRequest sets the switch's timezone, wall-clock date/time, and optional NTP server.
type ClockSyncRequest struct {
	Timezone  string `json:"timezone"`            // AOS-CX IANA name (e.g. "Asia/Jakarta"); optional override
	OffsetMin *int   `json:"offsetMin,omitempty"` // AOS-S minutes from UTC (e.g. 420 for UTC+7); nil uses PC offset
	NTPServer string `json:"ntpServer,omitempty"` // optional NTP server IP/hostname
	Save      bool   `json:"save"`
}

// PoESchedule represents a scheduled PoE automation stored natively inside the
// Aruba switch's Job/Schedule configuration (runs autonomously even when PC is off).
type PoESchedule struct {
	ID          string   `json:"id"`          // slug identifier, e.g. "sabtu_pagi"
	Name        string   `json:"name"`        // friendly display name
	Ports       []string `json:"ports"`       // switch ports, e.g. ["1/1/1", "1/1/2"] or ["1", "2"]
	PortsLabel  string   `json:"portsLabel"`  // compressed label, e.g. "1/1/1-1/1/8"
	ActionMode  string   `json:"actionMode"`  // "window" (ON -> OFF), "on", "off", "cycle" (reboot PoE)
	OnTime      string   `json:"onTime"`      // "HH:MM" (used for window, on, cycle)
	OffTime     string   `json:"offTime"`     // "HH:MM" (used for window, off)
	Recurrence  string   `json:"recurrence"`  // "weekly", "daily", "monthly", "once"
	Days        []int    `json:"days"`        // 0=Sun, 1=Mon, ..., 6=Sat (for "weekly")
	MonthDay    int      `json:"monthDay"`    // 1..31 (for "monthly")
	OnceDate    string   `json:"onceDate"`    // "YYYY-MM-DD" (for "once")
	Enabled     bool     `json:"enabled"`     // false when job/schedule is disabled
	Summary     string   `json:"summary"`     // human-readable schedule summary
	ManagedByMS bool     `json:"managedByMs"` // true when created by MySwitch (ms_poe_*)
}

// PoEScheduleDelete removes (or toggles enable/disable on) a scheduled PoE rule.
type PoEScheduleDelete struct {
	ID      string `json:"id"`
	Disable *bool  `json:"disable,omitempty"` // nil = delete completely; non-nil = enable/disable
	Save    bool   `json:"save"`
}

// PoEScheduleSaveRequest saves a PoESchedule and optionally syncs the switch's
// clock/timezone/NTP in the same SSH pass so scheduled triggers fire accurately.
type PoEScheduleSaveRequest struct {
	Schedule  PoESchedule `json:"schedule"`
	SyncClock bool        `json:"syncClock"`
	Timezone  string      `json:"timezone,omitempty"`
	NTPServer string      `json:"ntpServer,omitempty"`
	Save      bool        `json:"save"`
}

// BuildPoEScheduleSaveCommands builds combined (optional clock sync + PoE schedule) CLI lines.
// If existing schedules are supplied and one shares the same ID/slug, its old job/schedule
// entries are removed first so mode or trigger edits leave no stale rules behind.
func BuildPoEScheduleSaveCommands(f Family, req PoEScheduleSaveRequest, nowLocal time.Time, existing ...[]PoESchedule) ([]string, error) {
	schedCmds, err := BuildPoEScheduleCommands(f, req.Schedule, req.Save)
	if err != nil {
		return nil, err
	}
	var cleanupBody []string
	if len(existing) > 0 && len(existing[0]) > 0 {
		slug := NormalizeScheduleSlug(req.Schedule.ID)
		if req.Schedule.ID == "" {
			slug = NormalizeScheduleSlug(req.Schedule.Name)
		}
		for _, ex := range existing[0] {
			if ex.ID == req.Schedule.ID || NormalizeScheduleSlug(ex.ID) == slug {
				delCmds, derr := BuildPoEScheduleDeleteCommands(f, PoEScheduleDelete{ID: ex.ID, Save: false}, existing[0])
				if derr == nil {
					for _, c := range delCmds {
						if c != "configure terminal" && c != "end" && c != "write memory" {
							cleanupBody = append(cleanupBody, c)
						}
					}
				}
				break
			}
		}
	}
	if !req.SyncClock && len(cleanupBody) == 0 {
		return schedCmds, nil
	}
	var clockBody []string
	if req.SyncClock {
		clockCmds, err := BuildClockSyncCommands(f, ClockSyncRequest{
			Timezone:  req.Timezone,
			NTPServer: req.NTPServer,
			Save:      false,
		}, nowLocal)
		if err != nil {
			return nil, err
		}
		for _, c := range clockCmds {
			if c != "configure terminal" && c != "end" && c != "write memory" {
				clockBody = append(clockBody, c)
			}
		}
	}
	var merged []string
	merged = append(merged, "configure terminal")
	merged = append(merged, clockBody...)
	merged = append(merged, cleanupBody...)
	for _, c := range schedCmds {
		if c != "configure terminal" {
			merged = append(merged, c)
		}
	}
	return merged, nil
}

var (
	// Matches e.g. "Fri Oct 20 14:35:22 UTC 2026" or "Sun Nov 29 12:31:04 +07 2026" or "Fri Sep 30 07:32:50 2016"
	clockLineRe = regexp.MustCompile(`(?i)\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})\s+(\d{1,2}):(\d{2}):(\d{2})(?:\s+([A-Za-z0-9_+:-]+))?\s+(\d{4})\b`)
	// ISO-style fallback "2026-11-29 12:31:04"
	clockISORe  = regexp.MustCompile(`\b(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2}):(\d{2})\b`)
	hhmmRe      = regexp.MustCompile(`^([01]?\d|2[0-3]):([0-5]\d)$`)
	isoDateRe   = regexp.MustCompile(`^(\d{4})-(\d{2})-(\d{2})$`)
	slugCleanRe = regexp.MustCompile(`[^a-z0-9_]+`)
)

var monthMap = map[string]time.Month{
	"jan": time.January, "feb": time.February, "mar": time.March, "apr": time.April,
	"may": time.May, "jun": time.June, "jul": time.July, "aug": time.August,
	"sep": time.September, "oct": time.October, "nov": time.November, "dec": time.December,
}

// SuggestIANATimezone maps common UTC offsets (in minutes) to standard IANA
// timezone names accepted by Aruba AOS-CX "clock timezone".
func SuggestIANATimezone(offsetMin int) string {
	switch offsetMin {
	case 420:
		return "Asia/Jakarta"
	case 480:
		return "Asia/Singapore"
	case 540:
		return "Asia/Jayapura"
	case 0:
		return "UTC"
	case 60:
		return "Europe/Berlin"
	case 120:
		return "Europe/Helsinki"
	case 330:
		return "Asia/Kolkata"
	case 600:
		return "Australia/Sydney"
	case -300:
		return "America/New_York"
	case -360:
		return "America/Chicago"
	case -420:
		return "America/Denver"
	case -480:
		return "America/Los_Angeles"
	default:
		hrs := offsetMin / 60
		if hrs > 0 {
			return fmt.Sprintf("Etc/GMT-%d", hrs)
		} else if hrs < 0 {
			return fmt.Sprintf("Etc/GMT+%d", -hrs)
		}
		return "UTC"
	}
}

// ReadSwitchClock queries the live clock from the switch over SSH and compares
// its wall-clock date, weekday, and time against nowLocal (this PC's time).
func ReadSwitchClock(ctx context.Context, r Runner, f Family, snap *Snapshot, nowLocal time.Time) (SwitchClockStatus, error) {
	cmd := "show clock"
	if f == FamilyAOSS {
		cmd = "show time"
	}
	out, err := r.Run(ctx, cmd, 12*time.Second)
	if err != nil || IsCLIError(out) {
		alt := "show time"
		if cmd == "show time" {
			alt = "show clock"
		}
		if out2, err2 := r.Run(ctx, alt, 12*time.Second); err2 == nil && !IsCLIError(out2) {
			out, err = out2, nil
		}
	}
	if err != nil {
		return SwitchClockStatus{}, err
	}
	st := CompareSwitchClock(out, snap, nowLocal)
	return st, nil
}

// CompareSwitchClock parses raw "show clock" / "show time" output and compares
// the switch's wall-clock reading against nowLocal.
func CompareSwitchClock(raw string, snap *Snapshot, nowLocal time.Time) SwitchClockStatus {
	zoneName, offsetSec := nowLocal.Zone()
	offsetMin := offsetSec / 60
	if zoneName == "" || strings.HasPrefix(zoneName, "+") || strings.HasPrefix(zoneName, "-") {
		sign := "+"
		abs := offsetMin
		if abs < 0 {
			sign = "-"
			abs = -abs
		}
		zoneName = fmt.Sprintf("UTC%s%02d:%02d", sign, abs/60, abs%60)
	}
	st := SwitchClockStatus{
		Raw:         strings.TrimSpace(raw),
		PCTimeStr:   nowLocal.Format("2006-01-02 15:04:05"),
		PCWeekday:   weekdayID(nowLocal.Weekday()),
		PCTimezone:  zoneName,
		PCOffsetMin: offsetMin,
		SuggestedTZ: SuggestIANATimezone(offsetMin),
	}
	if snap != nil {
		st.SwitchTimezone = snap.Security.Timezone
		st.NTPServers = append([]string(nil), snap.Security.NTPServers...)
	}

	var swWall time.Time
	if m := clockLineRe.FindStringSubmatch(raw); m != nil {
		mon := monthMap[strings.ToLower(m[2][:3])]
		day, _ := strconv.Atoi(m[3])
		hr, _ := strconv.Atoi(m[4])
		min, _ := strconv.Atoi(m[5])
		sec, _ := strconv.Atoi(m[6])
		tzTok := strings.TrimSpace(m[7])
		yr, _ := strconv.Atoi(m[8])
		// Compare wall-clock directly in the PC's location so a UTC switch (05:30)
		// vs WIB PC (12:30) shows the real 7-hour schedule trigger discrepancy!
		swWall = time.Date(yr, mon, day, hr, min, sec, 0, nowLocal.Location())
		if tzTok != "" {
			st.SwitchTimezone = tzTok
		}
		st.Parsed = true
	} else if m := clockISORe.FindStringSubmatch(raw); m != nil {
		yr, _ := strconv.Atoi(m[1])
		mo, _ := strconv.Atoi(m[2])
		day, _ := strconv.Atoi(m[3])
		hr, _ := strconv.Atoi(m[4])
		min, _ := strconv.Atoi(m[5])
		sec, _ := strconv.Atoi(m[6])
		swWall = time.Date(yr, time.Month(mo), day, hr, min, sec, 0, nowLocal.Location())
		st.Parsed = true
	}

	if !st.Parsed {
		st.Warning = "Tidak dapat membaca format jam dari output switch. Periksa manual dengan 'show clock' / 'show time'."
		return st
	}

	st.SwitchTimeStr = swWall.Format("2006-01-02 15:04:05")
	st.SwitchWeekday = weekdayID(swWall.Weekday())
	drift := int(math.Round(swWall.Sub(nowLocal).Seconds()))
	st.DriftSeconds = drift
	absDrift := drift
	if absDrift < 0 {
		absDrift = -absDrift
	}
	st.InSync = absDrift <= 120 && swWall.Weekday() == nowLocal.Weekday() && swWall.Year() == nowLocal.Year()

	if !st.InSync {
		diffMin := absDrift / 60
		if swWall.Year() != nowLocal.Year() || swWall.Weekday() != nowLocal.Weekday() {
			st.Warning = fmt.Sprintf("Tanggal/Hari di switch meleset! Switch: %s, %s vs PC: %s, %s. Sinkronkan jam switch terlebih dahulu agar jadwal PoE tidak salah hari!", st.SwitchWeekday, st.SwitchTimeStr, st.PCWeekday, st.PCTimeStr)
		} else if diffMin >= 60 {
			st.Warning = fmt.Sprintf("Jam switch selisih %.1f jam dengan PC (kemungkinan Timezone switch masih UTC). Sinkronkan jam & timezone dulu agar jadwal PoE tepat waktu!", float64(absDrift)/3600.0)
		} else {
			st.Warning = fmt.Sprintf("Jam switch selisih %d menit %d detik dari jam PC. Disarankan sinkronkan jam switch.", diffMin, absDrift%60)
		}
	}
	return st
}

func weekdayID(w time.Weekday) string {
	return [...]string{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"}[w]
}

// BuildClockSyncCommands generates AOS-CX or AOS-S CLI commands to set the
// switch's timezone, current local date/time, and optional NTP server.
func BuildClockSyncCommands(f Family, req ClockSyncRequest, nowLocal time.Time) ([]string, error) {
	if f == FamilyInstantOn {
		return nil, fmt.Errorf("sinkronisasi jam via SSH tidak didukung pada switch Instant On")
	}
	_, offsetSec := nowLocal.Zone()
	offsetMin := offsetSec / 60
	if req.OffsetMin != nil {
		offsetMin = *req.OffsetMin
	}
	tzName := strings.TrimSpace(req.Timezone)
	if tzName == "" {
		tzName = SuggestIANATimezone(offsetMin)
	}
	if !regexp.MustCompile(`^[A-Za-z0-9_./+-]+$`).MatchString(tzName) {
		return nil, fmt.Errorf("nama timezone tidak valid: %s", tzName)
	}
	ntpSrv := strings.TrimSpace(req.NTPServer)
	if ntpSrv != "" && !safeHostToken(ntpSrv) {
		return nil, fmt.Errorf("alamat NTP server tidak valid: %s", ntpSrv)
	}

	cmds := []string{"configure terminal"}
	switch f {
	case FamilyAOSCX:
		cmds = append(cmds,
			"clock timezone "+tzName,
			"clock datetime "+nowLocal.Format("2006-01-02 15:04:05"),
		)
		if ntpSrv != "" {
			cmds = append(cmds, "ntp enable", "ntp server "+ntpSrv)
		}
	default: // AOS-S
		cmds = append(cmds,
			fmt.Sprintf("time timezone %d", offsetMin),
			fmt.Sprintf("time %s %s", nowLocal.Format("15:04:05"), nowLocal.Format("01/02/2006")),
		)
		if ntpSrv != "" {
			cmds = append(cmds, "timesync ntp", "ntp unicast", "ntp server "+ntpSrv, "ntp enable")
		}
	}
	cmds = append(cmds, "end")
	if req.Save {
		cmds = append(cmds, "write memory")
	}
	return cmds, nil
}

// NormalizeScheduleSlug creates a clean CLI-safe identifier for job/schedule names.
func NormalizeScheduleSlug(name string) string {
	s := strings.ToLower(strings.TrimSpace(name))
	s = strings.TrimPrefix(s, "ms_poe_")
	s = slugCleanRe.ReplaceAllString(s, "_")
	s = strings.Trim(s, "_")
	if s == "" {
		s = "sched"
	}
	if len(s) > 16 {
		s = strings.Trim(s[:16], "_")
	}
	return s
}

func normalizeHHMM(s string) (string, int, error) {
	s = strings.TrimSpace(s)
	m := hhmmRe.FindStringSubmatch(s)
	if m == nil {
		return "", 0, fmt.Errorf("format jam harus HH:MM (00:00 - 23:59), dapat %q", s)
	}
	h, _ := strconv.Atoi(m[1])
	min, _ := strconv.Atoi(m[2])
	return fmt.Sprintf("%02d:%02d", h, min), h*60 + min, nil
}

var aossDayNames = [7]string{"sun", "mon", "tue", "wed", "thu", "fri", "sat"}
var idDayShort = [7]string{"Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"}

func normDays(days []int) []int {
	seen := map[int]bool{}
	var out []int
	for _, d := range days {
		if d >= 0 && d <= 6 && !seen[d] {
			seen[d] = true
			out = append(out, d)
		}
	}
	sort.Ints(out)
	return out
}

func shiftDays(days []int, delta int) []int {
	var out []int
	for _, d := range days {
		out = append(out, ((d+delta)%7+7)%7)
	}
	return normDays(out)
}

// BuildPoEScheduleCommands compiles a PoESchedule into native Aruba AOS-CX or
// AOS-S Job/Schedule CLI commands (with optional clock sync prepended!).
func BuildPoEScheduleCommands(f Family, sched PoESchedule, save bool) ([]string, error) {
	if f == FamilyInstantOn {
		return nil, fmt.Errorf("PoE Schedule via CLI tidak didukung pada switch Instant On (gunakan portal Instant On)")
	}
	if len(sched.Ports) == 0 {
		return nil, fmt.Errorf("pilih minimal 1 port PoE")
	}
	for _, p := range sched.Ports {
		if !safePort.MatchString(p) {
			return nil, fmt.Errorf("nama port tidak valid: %q", p)
		}
	}
	slug := NormalizeScheduleSlug(sched.ID)
	if sched.ID == "" {
		slug = NormalizeScheduleSlug(sched.Name)
	}
	label := CleanPortName(sched.Name)
	if label == "" {
		label = slug
	}

	mode := strings.ToLower(strings.TrimSpace(sched.ActionMode))
	if mode == "" {
		mode = "window"
	}
	var onHHMM, offHHMM string
	var onMins, offMins int
	var err error
	if mode == "window" || mode == "on" || mode == "cycle" {
		onHHMM, onMins, err = normalizeHHMM(sched.OnTime)
		if err != nil {
			return nil, fmt.Errorf("Jam Nyala (ON): %w", err)
		}
	}
	if mode == "window" || mode == "off" {
		offHHMM, offMins, err = normalizeHHMM(sched.OffTime)
		if err != nil {
			return nil, fmt.Errorf("Jam Mati (OFF): %w", err)
		}
	}
	if mode == "window" && onHHMM == offHHMM {
		return nil, fmt.Errorf("Jam Nyala dan Jam Mati tidak boleh sama persis (%s)", onHHMM)
	}

	rec := strings.ToLower(strings.TrimSpace(sched.Recurrence))
	if rec == "" {
		rec = "weekly"
	}
	days := normDays(sched.Days)
	if rec == "weekly" && len(days) == 0 {
		return nil, fmt.Errorf("pilih minimal satu hari untuk jadwal mingguan")
	}
	if rec == "weekly" && len(days) == 7 {
		rec = "daily"
	}
	if rec == "monthly" && (sched.MonthDay < 1 || sched.MonthDay > 31) {
		return nil, fmt.Errorf("pilih tanggal bulan antara 1 sampai 31")
	}
	var onceTime time.Time
	if rec == "once" {
		if !isoDateRe.MatchString(strings.TrimSpace(sched.OnceDate)) {
			return nil, fmt.Errorf("pilih tanggal pelaksanaan (YYYY-MM-DD)")
		}
		onceTime, err = time.Parse("2006-01-02", strings.TrimSpace(sched.OnceDate))
		if err != nil {
			return nil, fmt.Errorf("tanggal tidak valid: %s", sched.OnceDate)
		}
	}

	// Overnight window detection (e.g. ON 18:00 Saturday -> OFF 02:00 Sunday)
	overnight := mode == "window" && offMins < onMins

	baseName := "ms_poe_" + slug
	onJob := baseName + "_on"
	offJob := baseName + "_off"
	cycJob := baseName + "_cyc"
	portsComp := CompressPorts(sched.Ports)

	cmds := []string{"configure terminal"}

	switch f {
	case FamilyAOSCX:
		// Clean any previous jobs/schedules with the same slug before recreating
		for _, sfx := range []string{"_on", "_off", "_cyc"} {
			// Only emit cleanup when updating an existing ID; harmless to recreate in place on CX,
			// so we clear triggers inside schedule blocks cleanly or recreate cleanly.
			_ = sfx
		}
		cxTrigger := func(hhmm string, shift int) string {
			switch rec {
			case "daily":
				return fmt.Sprintf("trigger on %s daily", hhmm)
			case "weekly":
				useDays := days
				if shift != 0 {
					useDays = shiftDays(days, shift)
				}
				// AOS-CX weekly days: 1=Sun, 2=Mon, ..., 7=Sat
				cxDays := make([]string, len(useDays))
				for i, d := range useDays {
					cxDays[i] = strconv.Itoa(d + 1)
				}
				return fmt.Sprintf("trigger on %s weekly %s", hhmm, strings.Join(cxDays, ","))
			case "monthly":
				md := sched.MonthDay + shift
				if md > 31 {
					md = 1
				}
				return fmt.Sprintf("trigger on %s monthly %d", hhmm, md)
			case "once":
				dt := onceTime.AddDate(0, 0, shift)
				return fmt.Sprintf("trigger at %s %s", hhmm, dt.Format("2006-01-02"))
			}
			return fmt.Sprintf("trigger on %s daily", hhmm)
		}

		emitCXJob := func(jName, descTag string, poeAction string) {
			cmds = append(cmds, "job "+jName, fmt.Sprintf("desc %s", cleanCXDesc(label+" ["+descTag+"] ports="+portsComp)))
			seq := 10
			cmds = append(cmds, fmt.Sprintf("%d cli config", seq))
			seq += 10
			if poeAction == "cycle" {
				for _, p := range sched.Ports {
					cmds = append(cmds, fmt.Sprintf("%d cli interface %s", seq, p))
					seq += 10
					cmds = append(cmds, fmt.Sprintf("%d cli no power-over-ethernet", seq))
					seq += 10
				}
				cmds = append(cmds, fmt.Sprintf("%d delay 10", seq))
				seq += 10
				for _, p := range sched.Ports {
					cmds = append(cmds, fmt.Sprintf("%d cli interface %s", seq, p))
					seq += 10
					cmds = append(cmds, fmt.Sprintf("%d cli power-over-ethernet", seq))
					seq += 10
				}
			} else {
				poeCmd := "power-over-ethernet"
				if poeAction == "off" {
					poeCmd = "no power-over-ethernet"
				}
				for _, p := range sched.Ports {
					cmds = append(cmds, fmt.Sprintf("%d cli interface %s", seq, p))
					seq += 10
					cmds = append(cmds, fmt.Sprintf("%d cli %s", seq, poeCmd))
					seq += 10
				}
			}
			cmds = append(cmds, fmt.Sprintf("%d cli end", seq), "exit")
		}

		emitCXSched := func(sName, jName, trig string) {
			cmds = append(cmds,
				"schedule "+sName,
				fmt.Sprintf("desc %s", cleanCXDesc(label+" ports="+portsComp)),
				"10 job "+jName,
				trig,
				"exit",
			)
		}

		switch mode {
		case "window":
			emitCXJob(onJob, "ON", "on")
			emitCXSched(onJob, onJob, cxTrigger(onHHMM, 0))
			offShift := 0
			if overnight {
				offShift = 1
			}
			emitCXJob(offJob, "OFF", "off")
			emitCXSched(offJob, offJob, cxTrigger(offHHMM, offShift))
		case "on":
			emitCXJob(onJob, "ON", "on")
			emitCXSched(onJob, onJob, cxTrigger(onHHMM, 0))
		case "off":
			emitCXJob(offJob, "OFF", "off")
			emitCXSched(offJob, offJob, cxTrigger(offHHMM, 0))
		case "cycle":
			emitCXJob(cycJob, "CYCLE", "cycle")
			emitCXSched(cycJob, cycJob, cxTrigger(onHHMM, 0))
		}

	default: // AOS-S / ProCurve
		aossWhen := func(hhmm string, shift int) (string, string) {
			switch rec {
			case "daily":
				return fmt.Sprintf("at %s", hhmm), ""
			case "weekly":
				useDays := days
				if shift != 0 {
					useDays = shiftDays(days, shift)
				}
				dNames := make([]string, len(useDays))
				for i, d := range useDays {
					dNames[i] = aossDayNames[d]
				}
				return fmt.Sprintf("at %s on %s", hhmm, strings.Join(dNames, ",")), ""
			case "monthly":
				md := sched.MonthDay + shift
				if md > 31 {
					md = 1
				}
				return fmt.Sprintf("at %s on %d", hhmm, md), ""
			case "once":
				dt := onceTime.AddDate(0, 0, shift)
				return fmt.Sprintf("at %s on %s", hhmm, dt.Format("01/02")), " count 1"
			}
			return fmt.Sprintf("at %s", hhmm), ""
		}

		switch mode {
		case "window":
			wOn, cOn := aossWhen(onHHMM, 0)
			offShift := 0
			if overnight {
				offShift = 1
			}
			wOff, cOff := aossWhen(offHHMM, offShift)
			cmds = append(cmds,
				fmt.Sprintf(`job %s %s config-save "interface %s power-over-ethernet"%s`, onJob, wOn, portsComp, cOn),
				fmt.Sprintf(`job %s %s config-save "no interface %s power-over-ethernet"%s`, offJob, wOff, portsComp, cOff),
			)
		case "on":
			wOn, cOn := aossWhen(onHHMM, 0)
			cmds = append(cmds,
				fmt.Sprintf(`job %s %s config-save "interface %s power-over-ethernet"%s`, onJob, wOn, portsComp, cOn),
			)
		case "off":
			wOff, cOff := aossWhen(offHHMM, 0)
			cmds = append(cmds,
				fmt.Sprintf(`job %s %s config-save "no interface %s power-over-ethernet"%s`, offJob, wOff, portsComp, cOff),
			)
		case "cycle":
			// On AOS-S, schedule OFF at HH:MM and ON 1 minute later at HH:MM+1!
			offM := onMins
			onM := (onMins + 1) % 1440
			onDayShift := 0
			if onMins+1 >= 1440 {
				onDayShift = 1
			}
			hhmm1 := fmt.Sprintf("%02d:%02d", offM/60, offM%60)
			hhmm2 := fmt.Sprintf("%02d:%02d", onM/60, onM%60)
			w1, c1 := aossWhen(hhmm1, 0)
			w2, c2 := aossWhen(hhmm2, onDayShift)
			cmds = append(cmds,
				fmt.Sprintf(`job %s %s config-save "no interface %s power-over-ethernet"%s`, offJob, w1, portsComp, c1),
				fmt.Sprintf(`job %s %s config-save "interface %s power-over-ethernet"%s`, onJob, w2, portsComp, c2),
			)
		}
	}

	cmds = append(cmds, "end")
	if save {
		cmds = append(cmds, "write memory")
	}
	return cmds, nil
}

// BuildPoEScheduleDeleteCommands generates CLI lines to remove or enable/disable
// a PoESchedule on AOS-CX or AOS-S.
func BuildPoEScheduleDeleteCommands(f Family, d PoEScheduleDelete, existing []PoESchedule) ([]string, error) {
	if f == FamilyInstantOn {
		return nil, fmt.Errorf("tidak didukung pada Instant On")
	}
	slug := NormalizeScheduleSlug(d.ID)
	base := "ms_poe_" + slug

	// Find exact job/schedule names from parsed schedules if it was a custom CLI job
	var rawNames []string
	for _, ex := range existing {
		if ex.ID == d.ID || NormalizeScheduleSlug(ex.ID) == slug {
			if ex.ManagedByMS {
				switch ex.ActionMode {
				case "window":
					rawNames = []string{base + "_on", base + "_off"}
				case "on":
					rawNames = []string{base + "_on"}
				case "off":
					rawNames = []string{base + "_off"}
				case "cycle":
					if f == FamilyAOSS {
						rawNames = []string{base + "_off", base + "_on"}
					} else {
						rawNames = []string{base + "_cyc"}
					}
				}
			} else {
				rawNames = []string{ex.ID}
			}
			break
		}
	}
	if len(rawNames) == 0 {
		rawNames = []string{base + "_on", base + "_off", base + "_cyc"}
	}

	cmds := []string{"configure terminal"}
	switch f {
	case FamilyAOSCX:
		for _, nm := range rawNames {
			if d.Disable != nil {
				cmds = append(cmds, "schedule "+nm)
				if *d.Disable {
					cmds = append(cmds, "disable")
				} else {
					cmds = append(cmds, "enable")
				}
				cmds = append(cmds, "exit")
			} else {
				cmds = append(cmds, "no schedule "+nm, "no job "+nm)
			}
		}
	default: // AOS-S
		for _, nm := range rawNames {
			if d.Disable != nil {
				if *d.Disable {
					cmds = append(cmds, fmt.Sprintf("job %s disable", nm))
				} else {
					cmds = append(cmds, fmt.Sprintf("job %s enable", nm))
				}
			} else {
				cmds = append(cmds, "no job "+nm)
			}
		}
	}
	cmds = append(cmds, "end")
	if d.Save {
		cmds = append(cmds, "write memory")
	}
	return cmds, nil
}

func cleanCXDesc(s string) string {
	s = CleanPortName(s)
	s = strings.ReplaceAll(s, `"`, "")
	if len(s) > 60 {
		s = strings.TrimSpace(s[:60])
	}
	return s
}

var (
	aossJobRe = regexp.MustCompile(`(?i)^job\s+(\S+)\s+at\s+(\d{1,2}:\d{2})(?:\s+on\s+(\S+))?(?:\s+config-save)?\s+"([^"]+)"(?:\s+count\s+(\d+))?`)
	aossDisRe = regexp.MustCompile(`(?i)^job\s+(\S+)\s+disable\b`)
	aossPoeRe = regexp.MustCompile(`(?i)^(no\s+)?interface\s+(\S+)\s+power-over-ethernet\b`)
)

// ParsePoESchedules extracts PoE schedules directly from a switch's running-config
// (zero extra SSH commands during background collection!). Pairs _on and _off
// MySwitch jobs into unified window schedules automatically.
func ParsePoESchedules(f Family, cfg string) []PoESchedule {
	if strings.TrimSpace(cfg) == "" || f == FamilyInstantOn {
		return nil
	}
	if f == FamilyAOSCX {
		return parsePoESchedulesCX(cfg)
	}
	return parsePoESchedulesAOSS(cfg)
}

func parsePoESchedulesAOSS(cfg string) []PoESchedule {
	type rawJob struct {
		name    string
		hhmm    string
		onSpec  string
		poeOn   bool
		ports   []string
		pLabel  string
		count   int
		enabled bool
	}
	var order []string
	jobs := map[string]*rawJob{}
	disabled := map[string]bool{}

	for _, rawLine := range strings.Split(strings.ReplaceAll(cfg, "\r\n", "\n"), "\n") {
		line := strings.TrimSpace(rawLine)
		if m := aossDisRe.FindStringSubmatch(line); m != nil {
			disabled[m[1]] = true
			continue
		}
		m := aossJobRe.FindStringSubmatch(line)
		if m == nil {
			continue
		}
		pm := aossPoeRe.FindStringSubmatch(strings.TrimSpace(m[4]))
		if pm == nil {
			continue
		}
		hhmm, _, err := normalizeHHMM(m[2])
		if err != nil {
			hhmm = m[2]
		}
		cnt := 0
		if m[5] != "" {
			cnt, _ = strconv.Atoi(m[5])
		}
		j := &rawJob{
			name:    m[1],
			hhmm:    hhmm,
			onSpec:  strings.ToLower(strings.TrimSpace(m[3])),
			poeOn:   strings.TrimSpace(pm[1]) == "",
			ports:   ExpandPorts(pm[2]),
			pLabel:  pm[2],
			count:   cnt,
			enabled: true,
		}
		jobs[j.name] = j
		order = append(order, j.name)
	}
	for nm := range disabled {
		if j, ok := jobs[nm]; ok {
			j.enabled = false
		}
	}

	consumed := map[string]bool{}
	var out []PoESchedule
	for _, nm := range order {
		if consumed[nm] {
			continue
		}
		j := jobs[nm]
		rec, days, mday, onceDate := parseAOSSOnSpec(j.onSpec, j.count)
		if strings.HasPrefix(nm, "ms_poe_") && (strings.HasSuffix(nm, "_on") || strings.HasSuffix(nm, "_off")) {
			slug := strings.TrimSuffix(strings.TrimSuffix(strings.TrimPrefix(nm, "ms_poe_"), "_on"), "_off")
			jOn := jobs["ms_poe_"+slug+"_on"]
			jOff := jobs["ms_poe_"+slug+"_off"]
			if jOn != nil && jOff != nil {
				consumed["ms_poe_"+slug+"_on"] = true
				consumed["ms_poe_"+slug+"_off"] = true
				recOn, daysOn, mdOn, onceOn := parseAOSSOnSpec(jOn.onSpec, jOn.count)
				sc := PoESchedule{
					ID:          slug,
					Name:        prettySlug(slug),
					Ports:       jOn.ports,
					PortsLabel:  jOn.pLabel,
					ActionMode:  "window",
					OnTime:      jOn.hhmm,
					OffTime:     jOff.hhmm,
					Recurrence:  recOn,
					Days:        daysOn,
					MonthDay:    mdOn,
					OnceDate:    onceOn,
					Enabled:     jOn.enabled && jOff.enabled,
					ManagedByMS: true,
				}
				sc.Summary = formatScheduleSummary(sc)
				out = append(out, sc)
				continue
			}
			consumed[nm] = true
			mode := "off"
			onT, offT := "", j.hhmm
			if j.poeOn {
				mode = "on"
				onT, offT = j.hhmm, ""
			}
			sc := PoESchedule{
				ID:          slug,
				Name:        prettySlug(slug),
				Ports:       j.ports,
				PortsLabel:  j.pLabel,
				ActionMode:  mode,
				OnTime:      onT,
				OffTime:     offT,
				Recurrence:  rec,
				Days:        days,
				MonthDay:    mday,
				OnceDate:    onceDate,
				Enabled:     j.enabled,
				ManagedByMS: true,
			}
			sc.Summary = formatScheduleSummary(sc)
			out = append(out, sc)
			continue
		}
		consumed[nm] = true
		mode := "off"
		onT, offT := "", j.hhmm
		if j.poeOn {
			mode = "on"
			onT, offT = j.hhmm, ""
		}
		sc := PoESchedule{
			ID:          j.name,
			Name:        j.name,
			Ports:       j.ports,
			PortsLabel:  j.pLabel,
			ActionMode:  mode,
			OnTime:      onT,
			OffTime:     offT,
			Recurrence:  rec,
			Days:        days,
			MonthDay:    mday,
			OnceDate:    onceDate,
			Enabled:     j.enabled,
			ManagedByMS: false,
		}
		sc.Summary = formatScheduleSummary(sc)
		out = append(out, sc)
	}
	return out
}

func parseAOSSOnSpec(spec string, count int) (rec string, days []int, monthDay int, onceDate string) {
	if spec == "" {
		return "daily", nil, 0, ""
	}
	if strings.Contains(spec, "/") {
		parts := strings.SplitN(spec, "/", 2)
		m, err1 := strconv.Atoi(parts[0])
		d, err2 := strconv.Atoi(parts[1])
		if err1 == nil && err2 == nil {
			yr := time.Now().Year()
			return "once", nil, 0, fmt.Sprintf("%04d-%02d-%02d", yr, m, d)
		}
	}
	if md, err := strconv.Atoi(spec); err == nil && md >= 1 && md <= 31 {
		return "monthly", nil, md, ""
	}
	dayIdx := map[string]int{"sun": 0, "mon": 1, "tue": 2, "wed": 3, "thu": 4, "fri": 5, "sat": 6}
	var ds []int
	for _, tok := range strings.Split(spec, ",") {
		tok = strings.TrimSpace(tok)
		if strings.Contains(tok, "-") {
			ab := strings.SplitN(tok, "-", 2)
			i1, ok1 := dayIdx[ab[0]]
			i2, ok2 := dayIdx[ab[1]]
			if ok1 && ok2 {
				for cur := i1; ; cur = (cur + 1) % 7 {
					ds = append(ds, cur)
					if cur == i2 || len(ds) >= 7 {
						break
					}
				}
			}
		} else if idx, ok := dayIdx[tok]; ok {
			ds = append(ds, idx)
		}
	}
	ds = normDays(ds)
	if len(ds) == 7 {
		return "daily", nil, 0, ""
	}
	if len(ds) > 0 {
		return "weekly", ds, 0, ""
	}
	_ = count
	return "daily", nil, 0, ""
}

func parsePoESchedulesCX(cfg string) []PoESchedule {
	type cxJob struct {
		name   string
		desc   string
		ports  []string
		hasOn  bool
		hasOff bool
		hasDly bool
	}
	type cxSched struct {
		name     string
		desc     string
		jobName  string
		hhmm     string
		rec      string
		days     []int
		monthDay int
		onceDate string
		enabled  bool
	}
	jobs := map[string]*cxJob{}
	var schedOrder []string
	scheds := map[string]*cxSched{}

	for _, b := range splitConfig(cfg) {
		h := strings.TrimSpace(b.header)
		if strings.HasPrefix(h, "job ") {
			jName := strings.TrimSpace(h[4:])
			j := &cxJob{name: jName}
			var lastIface string
			seenP := map[string]bool{}
			for _, l := range b.lines {
				if strings.HasPrefix(l, "desc ") {
					j.desc = strings.TrimSpace(l[5:])
					continue
				}
				f := strings.Fields(l)
				// e.g. "20 cli interface 1/1/10" or "30 delay 10"
				if len(f) >= 3 && f[1] == "delay" {
					j.hasDly = true
				}
				if len(f) >= 3 && f[1] == "cli" {
					rest := strings.Join(f[2:], " ")
					switch {
					case strings.HasPrefix(rest, "interface "):
						lastIface = strings.TrimSpace(rest[len("interface "):])
					case rest == "power-over-ethernet":
						j.hasOn = true
						if lastIface != "" && !seenP[lastIface] {
							seenP[lastIface] = true
							j.ports = append(j.ports, lastIface)
						}
					case rest == "no power-over-ethernet":
						j.hasOff = true
						if lastIface != "" && !seenP[lastIface] {
							seenP[lastIface] = true
							j.ports = append(j.ports, lastIface)
						}
					}
				}
			}
			if j.hasOn || j.hasOff {
				jobs[jName] = j
			}
		} else if strings.HasPrefix(h, "schedule ") {
			sName := strings.TrimSpace(h[len("schedule "):])
			s := &cxSched{name: sName, enabled: true, rec: "daily"}
			for _, l := range b.lines {
				switch {
				case strings.HasPrefix(l, "desc "):
					s.desc = strings.TrimSpace(l[5:])
				case l == "disable":
					s.enabled = false
				case strings.Contains(l, " job "):
					f := strings.Fields(l)
					if len(f) >= 3 && f[1] == "job" {
						s.jobName = f[2]
					}
				case strings.HasPrefix(l, "trigger on "):
					// trigger on HH:MM {daily | weekly 1,7 | monthly 15}
					f := strings.Fields(l[len("trigger on "):])
					if len(f) >= 2 {
						s.hhmm, _, _ = normalizeHHMM(f[0])
						if s.hhmm == "" {
							s.hhmm = f[0]
						}
						switch f[1] {
						case "daily":
							s.rec = "daily"
						case "weekly":
							s.rec = "weekly"
							if len(f) >= 3 {
								for _, tok := range strings.Split(f[2], ",") {
									if n, err := strconv.Atoi(strings.TrimSpace(tok)); err == nil && n >= 1 && n <= 7 {
										s.days = append(s.days, n-1)
									}
								}
								s.days = normDays(s.days)
							}
						case "monthly":
							s.rec = "monthly"
							if len(f) >= 3 {
								s.monthDay, _ = strconv.Atoi(f[2])
							}
						}
					}
				case strings.HasPrefix(l, "trigger at "):
					f := strings.Fields(l[len("trigger at "):])
					if len(f) >= 2 {
						s.hhmm, _, _ = normalizeHHMM(f[0])
						if s.hhmm == "" {
							s.hhmm = f[0]
						}
						s.rec = "once"
						s.onceDate = f[1]
					}
				}
			}
			scheds[sName] = s
			schedOrder = append(schedOrder, sName)
		}
	}

	extractLabel := func(desc, fallback string) string {
		if i := strings.Index(desc, " ["); i > 0 {
			return strings.TrimSpace(desc[:i])
		}
		if i := strings.Index(desc, " ports="); i > 0 {
			return strings.TrimSpace(desc[:i])
		}
		if desc != "" {
			return desc
		}
		return fallback
	}

	consumed := map[string]bool{}
	var out []PoESchedule
	for _, nm := range schedOrder {
		if consumed[nm] {
			continue
		}
		s := scheds[nm]
		j := jobs[s.jobName]
		if j == nil {
			continue
		}
		pLabel := CompressPorts(j.ports)
		if strings.HasPrefix(nm, "ms_poe_") && (strings.HasSuffix(nm, "_on") || strings.HasSuffix(nm, "_off") || strings.HasSuffix(nm, "_cyc")) {
			slug := strings.TrimPrefix(nm, "ms_poe_")
			for _, sfx := range []string{"_on", "_off", "_cyc"} {
				slug = strings.TrimSuffix(slug, sfx)
			}
			sOn, sOff := scheds["ms_poe_"+slug+"_on"], scheds["ms_poe_"+slug+"_off"]
			if sOn != nil && sOff != nil && jobs[sOn.jobName] != nil && jobs[sOff.jobName] != nil {
				consumed["ms_poe_"+slug+"_on"] = true
				consumed["ms_poe_"+slug+"_off"] = true
				jOn := jobs[sOn.jobName]
				sc := PoESchedule{
					ID:          slug,
					Name:        extractLabel(sOn.desc, prettySlug(slug)),
					Ports:       jOn.ports,
					PortsLabel:  CompressPorts(jOn.ports),
					ActionMode:  "window",
					OnTime:      sOn.hhmm,
					OffTime:     sOff.hhmm,
					Recurrence:  sOn.rec,
					Days:        sOn.days,
					MonthDay:    sOn.monthDay,
					OnceDate:    sOn.onceDate,
					Enabled:     sOn.enabled && sOff.enabled,
					ManagedByMS: true,
				}
				sc.Summary = formatScheduleSummary(sc)
				out = append(out, sc)
				continue
			}
			consumed[nm] = true
			mode := "on"
			onT, offT := s.hhmm, ""
			if j.hasOn && j.hasOff && j.hasDly {
				mode = "cycle"
			} else if j.hasOff && !j.hasOn {
				mode = "off"
				onT, offT = "", s.hhmm
			}
			sc := PoESchedule{
				ID:          slug,
				Name:        extractLabel(s.desc, prettySlug(slug)),
				Ports:       j.ports,
				PortsLabel:  pLabel,
				ActionMode:  mode,
				OnTime:      onT,
				OffTime:     offT,
				Recurrence:  s.rec,
				Days:        s.days,
				MonthDay:    s.monthDay,
				OnceDate:    s.onceDate,
				Enabled:     s.enabled,
				ManagedByMS: true,
			}
			sc.Summary = formatScheduleSummary(sc)
			out = append(out, sc)
			continue
		}

		consumed[nm] = true
		mode := "on"
		onT, offT := s.hhmm, ""
		if j.hasOn && j.hasOff {
			mode = "cycle"
		} else if j.hasOff && !j.hasOn {
			mode = "off"
			onT, offT = "", s.hhmm
		}
		sc := PoESchedule{
			ID:          s.name,
			Name:        extractLabel(s.desc, s.name),
			Ports:       j.ports,
			PortsLabel:  pLabel,
			ActionMode:  mode,
			OnTime:      onT,
			OffTime:     offT,
			Recurrence:  s.rec,
			Days:        s.days,
			MonthDay:    s.monthDay,
			OnceDate:    s.onceDate,
			Enabled:     s.enabled,
			ManagedByMS: false,
		}
		sc.Summary = formatScheduleSummary(sc)
		out = append(out, sc)
	}
	return out
}

func prettySlug(s string) string {
	parts := strings.Split(strings.ReplaceAll(s, "_", " "), " ")
	for i, p := range parts {
		if len(p) > 0 {
			parts[i] = strings.ToUpper(p[:1]) + p[1:]
		}
	}
	return strings.Join(parts, " ")
}

func formatScheduleSummary(sc PoESchedule) string {
	var when string
	switch sc.Recurrence {
	case "daily":
		when = "Setiap Hari"
	case "weekly":
		if len(sc.Days) == 5 && sc.Days[0] == 1 && sc.Days[4] == 5 {
			when = "Senin–Jumat"
		} else if len(sc.Days) == 2 && sc.Days[0] == 0 && sc.Days[1] == 6 {
			when = "Sabtu & Minggu"
		} else {
			names := make([]string, len(sc.Days))
			for i, d := range sc.Days {
				if d >= 0 && d < 7 {
					names[i] = idDayShort[d]
				}
			}
			when = strings.Join(names, ", ")
		}
	case "monthly":
		when = fmt.Sprintf("Tiap Tanggal %d", sc.MonthDay)
	case "once":
		when = "Tanggal " + sc.OnceDate
	default:
		when = sc.Recurrence
	}

	switch sc.ActionMode {
	case "window":
		return fmt.Sprintf("%s · Nyala %s → Mati %s", when, sc.OnTime, sc.OffTime)
	case "on":
		return fmt.Sprintf("%s · Nyalakan PoE jam %s", when, sc.OnTime)
	case "off":
		return fmt.Sprintf("%s · Matikan PoE jam %s", when, sc.OffTime)
	case "cycle":
		return fmt.Sprintf("%s · Power-Cycle (Restart PoE) jam %s", when, sc.OnTime)
	}
	return when
}
