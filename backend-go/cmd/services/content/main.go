package main

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/home"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/team"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
)

// Standalone Content Microservice (Home CMS + Team Roster).
func main() {
	app.RunService("content-service", func(fb *firebase.Client) []app.Module {
		return []app.Module{
			health.NewModule(fb.Firestore),
			team.NewModule(fb.Firestore),
			home.NewModule(fb.Firestore),
		}
	})
}
