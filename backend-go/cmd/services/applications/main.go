package main

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/applications"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
)

// Standalone Hiring & Applications Microservice.
func main() {
	app.RunService("applications-service", func(fb *firebase.Client) []app.Module {
		return []app.Module{
			health.NewModule(fb.Firestore),
			applications.NewModule(fb.Firestore),
		}
	})
}
