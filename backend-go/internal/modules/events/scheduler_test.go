package events

import (
	"testing"
	"time"
)

func TestIsValidRollNo(t *testing.T) {
	valid := []string{
		"22A81A4344",
		"22a81a4344",
		" 23B91C0512 ",
		"24A81A4201",
	}
	for _, v := range valid {
		if !IsValidRollNo(v) {
			t.Fatalf("expected %q to be valid", v)
		}
	}

	invalid := []string{
		"",
		"22A81A434",   // too short (9 chars)
		"22A81A43445", // too long (11 chars)
		"2AA81A4344",  // letter in digit position 2
		"22181A4344",  // digit in letter position 3
		"22A8AA4344",  // letter in digit position 5
		"22A8114344",  // digit in letter position 6
		"22A81A434A",  // letter in trailing 4 digits
		"22-81-4344",  // symbols
	}
	for _, v := range invalid {
		if IsValidRollNo(v) {
			t.Fatalf("expected %q to be invalid", v)
		}
	}
}

func TestIsSameISTDay(t *testing.T) {
	// 2027-01-02 20:00 UTC == 2027-01-03 01:30 IST
	ev := time.Date(2027, 1, 3, 10, 0, 0, 0, istZone)
	nowSameIST := time.Date(2027, 1, 2, 20, 0, 0, 0, time.UTC)
	if !isSameISTDay(ev, nowSameIST) {
		t.Fatal("expected same IST calendar day to return true")
	}
	nowPrevIST := time.Date(2027, 1, 2, 18, 0, 0, 0, time.UTC) // 23:30 IST on Jan 2
	if isSameISTDay(ev, nowPrevIST) {
		t.Fatal("expected different IST calendar day to return false")
	}
}

func TestIsCompletedWithinWindow(t *testing.T) {
	ev := time.Date(2027, 1, 1, 10, 0, 0, 0, istZone)
	// Same day at 18:00 IST -> not ended yet
	if isCompletedWithinWindow(ev, time.Date(2027, 1, 1, 18, 0, 0, 0, istZone), feedbackLookback) {
		t.Fatal("expected ongoing event not to trigger feedback")
	}
	// Next day at 09:00 IST -> completed within 72h -> should trigger
	if !isCompletedWithinWindow(ev, time.Date(2027, 1, 2, 9, 0, 0, 0, istZone), feedbackLookback) {
		t.Fatal("expected recently completed event to trigger feedback")
	}
	// 5 days later -> outside 72h lookback -> must NOT trigger
	if isCompletedWithinWindow(ev, time.Date(2027, 1, 6, 9, 0, 0, 0, istZone), feedbackLookback) {
		t.Fatal("expected old completed event outside lookback window not to trigger")
	}
}
