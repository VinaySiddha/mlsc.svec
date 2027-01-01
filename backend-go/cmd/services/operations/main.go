package main

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/community"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/health"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/notifications"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/operations"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/modules/settings"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
)

// Standalone Operations & Platform Microservice.
func main() {
	cfg := config.Load()
	mail := mailer.New(cfg.GmailUser, cfg.GmailAppPassword)

	app.RunService("operations-service", func(fb *firebase.Client) []app.Module {
		return []app.Module{
			health.NewModule(fb.Firestore),
			operations.NewModule(fb.Firestore),
			notifications.NewModule(fb.Firestore, mail),
			settings.NewModule(fb.Firestore),
			community.NewModule(fb.Firestore),
		}
	})
}
