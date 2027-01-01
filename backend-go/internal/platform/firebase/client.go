package firebase

import (
	"context"
	"fmt"
	"log/slog"
	"os"

	"cloud.google.com/go/firestore"
	"cloud.google.com/go/storage"
	firebase "firebase.google.com/go/v4"
	"firebase.google.com/go/v4/auth"
	fbstorage "firebase.google.com/go/v4/storage"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"google.golang.org/api/option"
)

// Client bundles the official Firebase Admin SDK clients (Auth, Firestore, Storage).
type Client struct {
	App       *firebase.App
	Auth      *auth.Client
	Firestore *firestore.Client
	Storage   *fbstorage.Client
	Bucket    string
}

// New initializes Firebase Admin using Application Default Credentials (ADC) on Cloud Run,
// or an explicit service account JSON file when GOOGLE_APPLICATION_CREDENTIALS points to an existing file.
func New(ctx context.Context, cfg config.Config) (*Client, error) {
	fbCfg := &firebase.Config{
		ProjectID:     cfg.FirebaseProjectID,
		StorageBucket: cfg.FirebaseBucket,
	}

	var opts []option.ClientOption
	if cfg.CredentialsFile != "" {
		if _, err := os.Stat(cfg.CredentialsFile); err == nil {
			opts = append(opts, option.WithCredentialsFile(cfg.CredentialsFile))
			slog.Info("firebase: using explicit credentials file", "project", cfg.FirebaseProjectID)
		} else {
			slog.Warn("firebase: credentials file not found, falling back to ADC", "path", cfg.CredentialsFile)
		}
	} else {
		slog.Info("firebase: using Application Default Credentials (ADC)", "project", cfg.FirebaseProjectID)
	}

	app, err := firebase.NewApp(ctx, fbCfg, opts...)
	if err != nil {
		return nil, fmt.Errorf("init firebase app: %w", err)
	}

	authClient, err := app.Auth(ctx)
	if err != nil {
		return nil, fmt.Errorf("init firebase auth: %w", err)
	}

	fsClient, err := app.Firestore(ctx)
	if err != nil {
		return nil, fmt.Errorf("init firestore client: %w", err)
	}

	stClient, err := app.Storage(ctx)
	if err != nil {
		slog.Warn("firebase: storage client unavailable", "err", err)
	}

	return &Client{
		App:       app,
		Auth:      authClient,
		Firestore: fsClient,
		Storage:   stClient,
		Bucket:    cfg.FirebaseBucket,
	}, nil
}

// DefaultBucket returns the configured Cloud Storage bucket handle.
func (c *Client) DefaultBucket() (*storage.BucketHandle, error) {
	if c == nil || c.Storage == nil {
		return nil, fmt.Errorf("firebase storage unavailable")
	}
	return c.Storage.Bucket(c.Bucket)
}

// Close releases underlying gRPC connections cleanly on shutdown.
func (c *Client) Close() {
	if c != nil && c.Firestore != nil {
		if err := c.Firestore.Close(); err != nil {
			slog.Error("firebase: error closing firestore client", "err", err)
		}
	}
}
