package main

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/events"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
)

// Standalone Events Microservice (deploy independently with --build-arg SERVICE=events).
func main() {
	app.RunService("events-service", func(fb *firebase.Client) []app.Module {
		return []app.Module{
			health.NewModule(fb.Firestore),
			events.NewModule(fb.Firestore),
		}
	})
}
