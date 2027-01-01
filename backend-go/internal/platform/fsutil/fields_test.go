package fsutil

import (
	"testing"
	"time"
)

func TestFieldHelpers(t *testing.T) {
	now := time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC)
	d := map[string]any{
		"s":    "hello",
		"b":    true,
		"i64":  int64(42),
		"f64":  float64(7),
		"time": now,
		"list": []any{"React", "Go", 123, ""},
	}
	if Str(d, "s") != "hello" || Str(d, "missing") != "" {
		t.Fatalf("Str helper failed")
	}
	if !Bool(d, "b") || Bool(d, "missing") {
		t.Fatalf("Bool helper failed")
	}
	if Int(d, "i64") != 42 || Int(d, "f64") != 7 || Int(d, "missing") != 0 {
		t.Fatalf("Int helper failed")
	}
	if ISO(d, "time") != "2027-01-01T10:00:00Z" {
		t.Fatalf("ISO helper failed: %q", ISO(d, "time"))
	}
	list := StrSlice(d, "list")
	if len(list) != 2 || list[0] != "React" || list[1] != "Go" {
		t.Fatalf("StrSlice helper failed: %v", list)
	}
	if DefaultStr("", "fallback") != "fallback" {
		t.Fatalf("DefaultStr failed")
	}
}
