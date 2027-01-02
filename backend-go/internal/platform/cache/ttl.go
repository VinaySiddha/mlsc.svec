package cache

import (
	"sync"
	"time"
)

type entry[T any] struct {
	val       T
	expiresAt time.Time
}

// TTL is a tiny, concurrency-safe in-memory cache for reducing repeated Firestore reads.
type TTL[T any] struct {
	mu    sync.RWMutex
	items map[string]entry[T]
}

func NewTTL[T any]() *TTL[T] {
	return &TTL[T]{items: make(map[string]entry[T])}
}

func (c *TTL[T]) Get(key string) (T, bool) {
	c.mu.RLock()
	e, ok := c.items[key]
	c.mu.RUnlock()
	if !ok || time.Now().After(e.expiresAt) {
		var zero T
		return zero, false
	}
	return e.val, true
}

func (c *TTL[T]) Set(key string, val T, d time.Duration) {
	c.mu.Lock()
	c.items[key] = entry[T]{val: val, expiresAt: time.Now().Add(d)}
	c.mu.Unlock()
}

func (c *TTL[T]) Delete(key string) {
	c.mu.Lock()
	delete(c.items, key)
	c.mu.Unlock()
}

func (c *TTL[T]) Clear() {
	c.mu.Lock()
	clear(c.items)
	c.mu.Unlock()
}
