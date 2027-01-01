package fsutil

import (
	"fmt"
	"time"
)

// Str safely extracts a string value from a Firestore map.
func Str(d map[string]any, key string) string {
	v, ok := d[key]
	if !ok || v == nil {
		return ""
	}
	if s, ok := v.(string); ok {
		return s
	}
	return fmt.Sprint(v)
}

// Bool safely extracts a boolean value from a Firestore map.
func Bool(d map[string]any, key string) bool {
	b, _ := d[key].(bool)
	return b
}

// Int safely extracts an integer value from a Firestore map.
func Int(d map[string]any, key string) int {
	switch v := d[key].(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		return int(v)
	default:
		return 0
	}
}

// ISO safely formats a Firestore timestamp or string as RFC3339.
func ISO(d map[string]any, key string) string {
	v, ok := d[key]
	if !ok || v == nil {
		return ""
	}
	switch t := v.(type) {
	case time.Time:
		return t.UTC().Format(time.RFC3339)
	case string:
		return t
	default:
		return fmt.Sprint(t)
	}
}

// StrSlice safely extracts a []string from a Firestore []any field.
func StrSlice(d map[string]any, key string) []string {
	raw, ok := d[key].([]any)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if s, ok := item.(string); ok && s != "" {
			out = append(out, s)
		}
	}
	return out
}

// DefaultStr returns fallback if a is empty.
func DefaultStr(a, fallback string) string {
	if a != "" {
		return a
	}
	return fallback
}
