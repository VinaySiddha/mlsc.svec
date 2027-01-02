package users

import (
	"net/http"
	"sort"
	"strings"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"google.golang.org/api/iterator"
)

func (m *Module) commandPalette(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.UserFromContext(r.Context())
	ctx := r.Context()

	evts := make([]map[string]any, 0)
	if user.Role == roles.SuperAdmin || user.Role == roles.Admin || user.Role == roles.EventAdmin {
		it := m.fs.Collection("events").OrderBy("date", firestore.Desc).Limit(30).Documents(ctx)
		for {
			doc, err := it.Next()
			if err == iterator.Done {
				break
			}
			if err != nil {
				break
			}
			d := doc.Data()
			evts = append(evts, map[string]any{
				"id":       doc.Ref.ID,
				"title":    fsutil.DefaultStr(fsutil.Str(d, "title"), "Untitled Event"),
				"category": fsutil.DefaultStr(fsutil.Str(d, "category"), "Event"),
				"date":     fsutil.ISO(d, "date"),
			})
		}
		it.Stop()
	}

	usrs := make([]map[string]any, 0)
	if user.Role == roles.SuperAdmin || user.Role == roles.Admin {
		it := m.fs.Collection("users").Limit(50).Documents(ctx)
		for {
			doc, err := it.Next()
			if err == iterator.Done {
				break
			}
			if err != nil {
				break
			}
			d := doc.Data()
			name := fsutil.DefaultStr(fsutil.Str(d, "displayName"), fsutil.DefaultStr(fsutil.Str(d, "username"), fsutil.DefaultStr(fsutil.Str(d, "email"), "User")))
			usrs = append(usrs, map[string]any{
				"id":     doc.Ref.ID,
				"name":   name,
				"email":  fsutil.Str(d, "email"),
				"role":   fsutil.DefaultStr(fsutil.Str(d, "role"), "user"),
				"rollNo": fsutil.Str(d, "rollNo"),
			})
		}
		it.Stop()
	}

	httpx.JSON(w, http.StatusOK, map[string]any{"events": evts, "users": usrs})
}

func (m *Module) adminUserProfile(w http.ResponseWriter, r *http.Request) {
	identifier := strings.TrimSpace(r.URL.Query().Get("identifier"))
	if identifier == "" {
		httpx.Error(w, http.StatusBadRequest, "Invalid user identifier")
		return
	}
	ctx := r.Context()
	var userData map[string]any
	var userID string

	if strings.Contains(identifier, "@") {
		it := m.fs.Collection("users").Where("email", "==", identifier).Limit(1).Documents(ctx)
		if doc, err := it.Next(); err == nil {
			userID = doc.Ref.ID
			userData = doc.Data()
		}
		it.Stop()
	} else if httpx.IsValidDocID(identifier) {
		if doc, err := m.fs.Collection("users").Doc(identifier).Get(ctx); err == nil && doc.Exists() {
			userID = doc.Ref.ID
			userData = doc.Data()
		}
	}

	targetEmail := strings.ToLower(identifier)
	if userData != nil {
		if e := fsutil.Str(userData, "email"); e != "" {
			targetEmail = strings.ToLower(e)
		}
	}
	targetUID := userID
	if targetUID == "" && !strings.Contains(identifier, "@") {
		targetUID = identifier
	}

	evIt := m.fs.Collection("events").OrderBy("date", firestore.Desc).Documents(ctx)
	defer evIt.Stop()
	history := make([]map[string]any, 0)
	var guestFallback map[string]any

	for {
		evDoc, err := evIt.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			break
		}
		evData := evDoc.Data()
		regCol := evDoc.Ref.Collection("registrations")
		matched := make([]*firestore.DocumentSnapshot, 0)

		if strings.Contains(targetEmail, "@") {
			rIt := regCol.Where("email", "==", targetEmail).Documents(ctx)
			for {
				rd, err := rIt.Next()
				if err != nil {
					break
				}
				matched = append(matched, rd)
			}
			rIt.Stop()
		}
		if targetUID != "" && len(matched) == 0 {
			rIt := regCol.Where("userId", "==", targetUID).Documents(ctx)
			for {
				rd, err := rIt.Next()
				if err != nil {
					break
				}
				matched = append(matched, rd)
			}
			rIt.Stop()
		}

		seen := map[string]bool{}
		for _, rd := range matched {
			if seen[rd.Ref.ID] {
				continue
			}
			seen[rd.Ref.ID] = true
			d := rd.Data()
			if guestFallback == nil {
				guestFallback = d
			}
			history = append(history, map[string]any{
				"eventId":        evDoc.Ref.ID,
				"eventTitle":     fsutil.DefaultStr(fsutil.Str(evData, "title"), "Untitled Event"),
				"eventDate":      fsutil.ISO(evData, "date"),
				"eventCategory":  fsutil.DefaultStr(fsutil.Str(evData, "category"), "Workshop"),
				"registrationId": rd.Ref.ID,
				"registeredAt":   fsutil.ISO(d, "registeredAt"),
				"checkedIn":      fsutil.Bool(d, "checkedIn"),
				"checkedInAt":    fsutil.ISO(d, "checkedInAt"),
			})
		}
	}

	sort.Slice(history, func(i, j int) bool {
		return fsutil.Str(history[i], "eventDate") > fsutil.Str(history[j], "eventDate")
	})

	if userData == nil && guestFallback == nil {
		httpx.JSON(w, http.StatusOK, map[string]any{"found": false, "isGuest": false, "user": nil, "eventHistory": []any{}})
		return
	}

	isGuest := userData == nil
	src := userData
	if src == nil {
		src = guestFallback
	}
	uidOut := targetUID
	if uidOut == "" {
		uidOut = identifier
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"found":   true,
		"isGuest": isGuest,
		"user": map[string]any{
			"uid":         uidOut,
			"displayName": fsutil.DefaultStr(fsutil.Str(src, "displayName"), fsutil.DefaultStr(fsutil.Str(src, "name"), fsutil.DefaultStr(fsutil.Str(src, "email"), "Attendee"))),
			"username":    fsutil.Str(userData, "username"),
			"email":       fsutil.DefaultStr(fsutil.Str(src, "email"), targetEmail),
			"photoURL":    fsutil.Str(userData, "photoURL"),
			"role":        fsutil.DefaultStr(fsutil.Str(userData, "role"), "guest"),
			"domain":      nilIfEmpty(fsutil.Str(userData, "domain")),
			"phone":       fsutil.DefaultStr(fsutil.Str(src, "phone"), fsutil.Str(guestFallback, "phone")),
			"rollNo":      fsutil.DefaultStr(fsutil.Str(userData, "rollNo"), fsutil.Str(guestFallback, "rollNo")),
			"branch":      fsutil.DefaultStr(fsutil.Str(userData, "branch"), fsutil.Str(guestFallback, "branch")),
			"yearOfStudy": fsutil.DefaultStr(fsutil.Str(userData, "yearOfStudy"), fsutil.Str(guestFallback, "yearOfStudy")),
			"bio":         fsutil.Str(userData, "bio"),
			"disabled":    fsutil.Bool(userData, "disabled"),
			"createdAt":   fsutil.DefaultStr(fsutil.ISO(userData, "createdAt"), fsutil.ISO(guestFallback, "registeredAt")),
		},
		"eventHistory": history,
	})
}

func nilIfEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}
