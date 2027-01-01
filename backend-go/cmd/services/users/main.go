package main

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/profile"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/users"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
)

// Standalone Users & Profile Microservice.
func main() {
	app.RunService("users-service", func(fb *firebase.Client) []app.Module {
		return []app.Module{
			health.NewModule(fb.Firestore),
			users.NewModule(fb.Firestore),
			profile.NewModule(fb.Firestore),
		}
	})
}
