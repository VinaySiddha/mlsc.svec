package profile

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
)

type Repository struct {
	fs *firestore.Client
}

func NewRepository(fs *firestore.Client) *Repository {
	return &Repository{fs: fs}
}

func (r *Repository) GetPublicByUsername(ctx context.Context, username string) (*PublicProfile, string, error) {
	clean := strings.ToLower(strings.TrimSpace(username))
	if clean == "" {
		return nil, "", nil
	}

	it := r.fs.Collection("users").Where("username", "==", clean).Limit(1).Documents(ctx)
	defer it.Stop()
	doc, err := it.Next()
	if err == iterator.Done {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", fmt.Errorf("lookup username %s: %w", clean, err)
	}
	d := doc.Data()
	email, _ := d["email"].(string)

	return &PublicProfile{
		UID:            doc.Ref.ID,
		DisplayName:    strVal(d, "displayName"),
		Username:       strVal(d, "username"),
		Tagline:        strVal(d, "tagline"),
		Bio:            strVal(d, "bio"),
		PhotoURL:       strVal(d, "photoURL"),
		Role:           strVal(d, "role"),
		Location:       strVal(d, "location"),
		Branch:         strVal(d, "branch"),
		YearOfStudy:    strVal(d, "yearOfStudy"),
		GraduationYear: strVal(d, "graduationYear"),
		Skills:         strSlice(d, "skills"),
		Interests:      strSlice(d, "interests"),
		LinkedIn:       strVal(d, "linkedin"),
		GitHub:         strVal(d, "github"),
		Portfolio:      strVal(d, "portfolio"),
		Coins:          intVal(d, "coins"),
		ProblemsSolved: intVal(d, "studyProblemsSolved"),
		FollowersCount: intVal(d, "followersCount"),
		FollowingCount: intVal(d, "followingCount"),
		CreatedAt:      isoVal(d, "createdAt"),
	}, email, nil
}

func (r *Repository) GetEventActivity(ctx context.Context, uid, email string) (ActivityResponse, error) {
	evIt := r.fs.Collection("events").OrderBy("date", firestore.Desc).Documents(ctx)
	defer evIt.Stop()

	items := make([]EventActivityItem, 0)
	now := time.Now().UTC()

	for {
		evDoc, err := evIt.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return ActivityResponse{}, fmt.Errorf("list events for profile activity: %w", err)
		}
		evData := evDoc.Data()
		regCol := evDoc.Ref.Collection("registrations")

		var regDoc *firestore.DocumentSnapshot
		if uid != "" {
			it := regCol.Where("userId", "==", uid).Limit(1).Documents(ctx)
			if d, e := it.Next(); e == nil {
				regDoc = d
			}
			it.Stop()
		}
		if regDoc == nil && email != "" {
			it := regCol.Where("email", "==", email).Limit(1).Documents(ctx)
			if d, e := it.Next(); e == nil {
				regDoc = d
			}
			it.Stop()
		}
		if regDoc == nil {
			continue
		}

		rd := regDoc.Data()
		eventDate := isoVal(evData, "date")
		checkedIn, _ := rd["checkedIn"].(bool)
		status := computeEventStatus(eventDate, checkedIn, now)

		cat := strVal(evData, "category")
		if cat == "" {
			cat = "Workshop"
		}
		items = append(items, EventActivityItem{
			EventID:      evDoc.Ref.ID,
			EventTitle:   strVal(evData, "title"),
			Category:     cat,
			EventDate:    eventDate,
			EventTime:    strVal(evData, "time"),
			Venue:        strVal(evData, "venue"),
			BannerImage:  firstString(strVal(evData, "bannerImage"), strVal(evData, "listImage")),
			RegisteredAt: isoVal(rd, "registeredAt"),
			CheckedIn:    checkedIn,
			CheckedInAt:  isoVal(rd, "checkedInAt"),
			Status:       status,
		})
	}

	// Include legacy entries stored only under users/{uid}/registeredEvents
	seen := make(map[string]struct{}, len(items))
	for _, it := range items {
		seen[it.EventID] = struct{}{}
	}
	if uid != "" {
		legIt := r.fs.Collection("users").Doc(uid).Collection("registeredEvents").Documents(ctx)
		for {
			doc, err := legIt.Next()
			if err == iterator.Done {
				break
			}
			if err != nil {
				break
			}
			d := doc.Data()
			eventID := firstString(strVal(d, "eventId"), doc.Ref.ID)
			if _, exists := seen[eventID]; exists {
				continue
			}
			seen[eventID] = struct{}{}
			eventDate := isoVal(d, "eventDate")
			checkedIn, _ := d["checkedIn"].(bool)
			cat := strVal(d, "category")
			if cat == "" {
				cat = "Event"
			}
			items = append(items, EventActivityItem{
				EventID:      eventID,
				EventTitle:   firstString(strVal(d, "eventTitle"), "Registered Event"),
				Category:     cat,
				EventDate:    eventDate,
				EventTime:    strVal(d, "eventTime"),
				Venue:        strVal(d, "venue"),
				RegisteredAt: isoVal(d, "registeredAt"),
				CheckedIn:    checkedIn,
				CheckedInAt:  isoVal(d, "checkedInAt"),
				Status:       computeEventStatus(eventDate, checkedIn, now),
			})
		}
		legIt.Stop()
	}

	sort.Slice(items, func(i, j int) bool {
		return items[i].EventDate > items[j].EventDate
	})

	var stats ActivityStats
	stats.TotalRegistered = len(items)
	for _, it := range items {
		switch it.Status {
		case "attended":
			stats.Attended++
		case "upcoming":
			stats.Upcoming++
		case "missed":
			stats.Missed++
		}
	}
	past := stats.Attended + stats.Missed
	if past > 0 {
		stats.AttendanceRate = int(float64(stats.Attended)/float64(past)*100 + 0.5)
	} else if stats.Attended > 0 {
		stats.AttendanceRate = 100
	}

	return ActivityResponse{Events: items, Stats: stats}, nil
}

func computeEventStatus(dateISO string, checkedIn bool, now time.Time) string {
	if checkedIn {
		return "attended"
	}
	if dateISO == "" {
		return "registered"
	}
	t, err := time.Parse(time.RFC3339, dateISO)
	if err != nil {
		return "registered"
	}
	endOfDay := time.Date(t.Year(), t.Month(), t.Day(), 23, 59, 59, 0, time.UTC)
	if !endOfDay.Before(now) {
		return "upcoming"
	}
	return "missed"
}

func strVal(d map[string]any, key string) string {
	v, ok := d[key]
	if !ok || v == nil {
		return ""
	}
	s, _ := v.(string)
	return s
}

func intVal(d map[string]any, key string) int {
	switch v := d[key].(type) {
	case int:
		return v
	case int64:
		return int(v)
	case float64:
		return int(v)
	default:
		return 0
	}
}

func strSlice(d map[string]any, key string) []string {
	raw, ok := d[key].([]any)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if s, ok := item.(string); ok && s != "" {
			out = append(out, s)
		}
	}
	return out
}

func isoVal(d map[string]any, key string) string {
	v, ok := d[key]
	if !ok || v == nil {
		return ""
	}
	switch t := v.(type) {
	case time.Time:
		return t.UTC().Format(time.RFC3339)
	case string:
		return t
	default:
		return fmt.Sprint(t)
	}
}

func firstString(a, b string) string {
	if a != "" {
		return a
	}
	return b
}
