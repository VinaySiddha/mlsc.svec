package storage

import (
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/firebase"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
)

const maxUploadBytes = 10 << 20 // 10 MiB

var allowedFolders = map[string]struct{}{
	"events":          {},
	"home/hero":       {},
	"home/ambassadors": {},
	"home/gallery":    {},
	"team":            {},
	"user-profiles":   {},
}

var allowedMIMEs = map[string]string{
	"image/jpeg":      ".jpg",
	"image/png":       ".png",
	"image/webp":      ".webp",
	"image/gif":       ".gif",
	"application/pdf": ".pdf",
}

var safeNameRe = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

// Module provides authenticated, validated uploads to Firebase Cloud Storage.
type Module struct {
	fb *firebase.Client
}

func NewModule(fb *firebase.Client) *Module { return &Module{fb: fb} }
func (m *Module) Name() string               { return "storage" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.EventManagers...))
		adm.Post("/storage/upload", m.upload)
		adm.Delete("/storage/object", m.deleteObject)
	})
}

func (m *Module) upload(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxUploadBytes+(1<<20))
	if err := r.ParseMultipartForm(maxUploadBytes); err != nil {
		httpx.Error(w, http.StatusRequestEntityTooLarge, "Upload exceeds 10 MB limit or is invalid.")
		return
	}

	folder := strings.Trim(strings.TrimSpace(r.FormValue("folder")), "/")
	if _, ok := allowedFolders[folder]; !ok {
		httpx.Error(w, http.StatusBadRequest, "Invalid upload folder.")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "Missing file field.")
		return
	}
	defer func() { _ = file.Close() }()

	if header.Size > maxUploadBytes {
		httpx.Error(w, http.StatusRequestEntityTooLarge, "File exceeds 10 MB limit.")
		return
	}

	data, err := io.ReadAll(io.LimitReader(file, maxUploadBytes+1))
	if err != nil || len(data) > maxUploadBytes {
		httpx.Error(w, http.StatusRequestEntityTooLarge, "File exceeds 10 MB limit.")
		return
	}

	detectedMIME := http.DetectContentType(data)
	ext, ok := allowedMIMEs[detectedMIME]
	if !ok {
		httpx.Error(w, http.StatusUnsupportedMediaType, "Only JPEG, PNG, WebP, GIF, and PDF files are allowed.")
		return
	}

	base := safeNameRe.ReplaceAllString(filepath.Base(header.Filename), "_")
	if base == "" || base == "." {
		base = "upload" + ext
	}
	objectPath := fmt.Sprintf("%s/%d_%s", folder, time.Now().UnixMilli(), base)

	bucket, err := m.fb.DefaultBucket()
	if err != nil {
		httpx.Error(w, http.StatusServiceUnavailable, "Storage backend unavailable.")
		return
	}

	wc := bucket.Object(objectPath).NewWriter(r.Context())
	wc.ContentType = detectedMIME
	if _, err := wc.Write(data); err != nil {
		_ = wc.Close()
		httpx.Error(w, http.StatusInternalServerError, "Failed to write file to storage.")
		return
	}
	if err := wc.Close(); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to finalize file upload.")
		return
	}

	publicURL := fmt.Sprintf(
		"https://firebasestorage.googleapis.com/v0/b/%s/o/%s?alt=media",
		url.PathEscape(m.fb.Bucket),
		url.QueryEscape(objectPath),
	)
	httpx.JSON(w, http.StatusCreated, map[string]any{
		"success":     true,
		"path":        objectPath,
		"contentType": detectedMIME,
		"url":         publicURL,
	})
}

func (m *Module) deleteObject(w http.ResponseWriter, r *http.Request) {
	objectPath := strings.TrimSpace(r.URL.Query().Get("path"))
	if objectPath == "" || strings.Contains(objectPath, "..") || strings.HasPrefix(objectPath, "/") {
		httpx.Error(w, http.StatusBadRequest, "Invalid object path.")
		return
	}
	bucket, err := m.fb.DefaultBucket()
	if err != nil {
		httpx.Error(w, http.StatusServiceUnavailable, "Storage backend unavailable.")
		return
	}
	if err := bucket.Object(objectPath).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete object.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"success": true})
}
