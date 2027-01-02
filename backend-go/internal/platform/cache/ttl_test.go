package cache

import (
	"testing"
	"time"
)

func TestTTL(t *testing.T) {
	c := NewTTL[string]()
	if _, ok := c.Get("missing"); ok {
		t.Fatal("expected cache miss")
	}
	c.Set("k", "v", 200*time.Millisecond)
	if got, ok := c.Get("k"); !ok || got != "v" {
		t.Fatalf("expected hit (v, true), got (%q, %v)", got, ok)
	}
	c.Delete("k")
	if _, ok := c.Get("k"); ok {
		t.Fatal("expected miss after delete")
	}
	c.Set("exp", "old", 10*time.Millisecond)
	time.Sleep(25 * time.Millisecond)
	if _, ok := c.Get("exp"); ok {
		t.Fatal("expected miss after expiry")
	}
	c.Set("a", "1", time.Second)
	c.Clear()
	if _, ok := c.Get("a"); ok {
		t.Fatal("expected miss after clear")
	}
}
