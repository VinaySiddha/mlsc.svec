package events

import (
	"context"
	"fmt"
	"sort"
	"time"

	"cloud.google.com/go/firestore"
	"cloud.google.com/go/firestore/apiv1/firestorepb"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/cache"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type Repository struct {
	fs          *firestore.Client
	listCache   *cache.TTL[[]Event]
	eventCache  *cache.TTL[Event]
	countsCache *cache.TTL[[2]int]
}

func NewRepository(fs *firestore.Client) *Repository {
	return &Repository{
		fs:          fs,
		listCache:   cache.NewTTL[[]Event](),
		eventCache:  cache.NewTTL[Event](),
		countsCache: cache.NewTTL[[2]int](),
	}
}

func (r *Repository) InvalidateCache(eventID string) {
	r.listCache.Clear()
	if eventID != "" {
		r.eventCache.Delete(eventID)
		r.countsCache.Delete(eventID)
	} else {
		r.eventCache.Clear()
		r.countsCache.Clear()
	}
}

func (r *Repository) ListEvents(ctx context.Context) ([]Event, error) {
	if cached, ok := r.listCache.Get("all"); ok {
		return cached, nil
	}
	// Read all events without OrderBy so documents with missing/mixed date types aren't skipped.
	it := r.fs.Collection("events").Documents(ctx)
	defer it.Stop()

	out := make([]Event, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("list events: %w", err)
		}
		out = append(out, mapEvent(doc.Ref.ID, doc.Data()))
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].Date > out[j].Date
	})
	r.listCache.Set("all", out, 5*time.Minute)
	return out, nil
}

func (r *Repository) GetEvent(ctx context.Context, id string) (*Event, error) {
	if cached, ok := r.eventCache.Get(id); ok {
		ev := cached
		return &ev, nil
	}
	doc, err := r.fs.Collection("events").Doc(id).Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return nil, nil
		}
		return nil, fmt.Errorf("get event %s: %w", id, err)
	}
	ev := mapEvent(doc.Ref.ID, doc.Data())
	r.eventCache.Set(id, ev, 2*time.Minute)
	return &ev, nil
}

func (r *Repository) CreateEvent(ctx context.Context, req UpsertEventRequest) (string, error) {
	docRef := r.fs.Collection("events").NewDoc()
	data := map[string]any{
		"title":             req.Title,
		"description":       req.Description,
		"category":          fsutil.DefaultStr(req.Category, "Workshop"),
		"date":              req.Date,
		"time":              req.Time,
		"venue":             req.Venue,
		"eventLink":         req.EventLink,
		"feedbackLink":      req.FeedbackLink,
		"bannerImage":       req.BannerImage,
		"listImage":         req.ListImage,
		"registrationOpen":  req.RegistrationOpen,
		"registrationLimit": req.RegistrationLimit,
		"registrationFee":   req.RegistrationFee,
		"createdAt":         firestore.ServerTimestamp,
	}
	if _, err := docRef.Set(ctx, data); err != nil {
		return "", fmt.Errorf("create event: %w", err)
	}
	r.InvalidateCache(docRef.ID)
	return docRef.ID, nil
}

func (r *Repository) UpdateEvent(ctx context.Context, id string, req UpsertEventRequest) error {
	_, err := r.fs.Collection("events").Doc(id).Update(ctx, []firestore.Update{
		{Path: "title", Value: req.Title},
		{Path: "description", Value: req.Description},
		{Path: "category", Value: fsutil.DefaultStr(req.Category, "Workshop")},
		{Path: "date", Value: req.Date},
		{Path: "time", Value: req.Time},
		{Path: "venue", Value: req.Venue},
		{Path: "eventLink", Value: req.EventLink},
		{Path: "feedbackLink", Value: req.FeedbackLink},
		{Path: "bannerImage", Value: req.BannerImage},
		{Path: "listImage", Value: req.ListImage},
		{Path: "registrationOpen", Value: req.RegistrationOpen},
		{Path: "registrationLimit", Value: req.RegistrationLimit},
		{Path: "registrationFee", Value: req.RegistrationFee},
		{Path: "updatedAt", Value: firestore.ServerTimestamp},
	})
	if err != nil {
		return fmt.Errorf("update event %s: %w", id, err)
	}
	r.InvalidateCache(id)
	return nil
}

func (r *Repository) DeleteEvent(ctx context.Context, id string) error {
	_, err := r.fs.Collection("events").Doc(id).Delete(ctx)
	if err != nil {
		return fmt.Errorf("delete event %s: %w", id, err)
	}
	r.InvalidateCache(id)
	return nil
}

func (r *Repository) ListRegistrations(ctx context.Context, eventID string) ([]Registration, error) {
	it := r.fs.Collection("events").Doc(eventID).Collection("registrations").OrderBy("registeredAt", firestore.Desc).Documents(ctx)
	defer it.Stop()

	out := make([]Registration, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("list registrations for %s: %w", eventID, err)
		}
		out = append(out, mapRegistration(doc.Ref.ID, doc.Data()))
	}
	return out, nil
}

func aggregationCount(q firestore.Query, ctx context.Context) (int, error) {
	res, err := q.NewAggregationQuery().WithCount("cnt").Get(ctx)
	if err != nil {
		return 0, err
	}
	v, ok := res["cnt"]
	if !ok {
		return 0, nil
	}
	if pv, ok := v.(*firestorepb.Value); ok {
		return int(pv.GetIntegerValue()), nil
	}
	if i, ok := v.(int64); ok {
		return int(i), nil
	}
	return 0, nil
}

func (r *Repository) GetEventCounts(ctx context.Context, eventID string) (total int, checkedIn int, err error) {
	if cached, ok := r.countsCache.Get(eventID); ok {
		return cached[0], cached[1], nil
	}
	regCol := r.fs.Collection("events").Doc(eventID).Collection("registrations")
	total, err = aggregationCount(regCol.Query, ctx)
	if err == nil {
		checkedIn, err = aggregationCount(regCol.Where("checkedIn", "==", true), ctx)
		if err == nil {
			r.countsCache.Set(eventID, [2]int{total, checkedIn}, 2*time.Minute)
			return total, checkedIn, nil
		}
	}
	// Fallback if aggregation query is unavailable
	regs, err := r.ListRegistrations(ctx, eventID)
	if err != nil {
		return 0, 0, err
	}
	for _, reg := range regs {
		if reg.CheckedIn {
			checkedIn++
		}
	}
	r.countsCache.Set(eventID, [2]int{len(regs), checkedIn}, 2*time.Minute)
	return len(regs), checkedIn, nil
}

func (r *Repository) SetCheckIn(ctx context.Context, eventID, regID string, checkedIn bool) (string, error) {
	var checkedInAt any = nil
	checkedInAtStr := ""
	if checkedIn {
		now := time.Now().UTC().Format(time.RFC3339)
		checkedInAt = now
		checkedInAtStr = now
	}
	_, err := r.fs.Collection("events").Doc(eventID).Collection("registrations").Doc(regID).Update(ctx, []firestore.Update{
		{Path: "checkedIn", Value: checkedIn},
		{Path: "checkedInAt", Value: checkedInAt},
	})
	if err != nil {
		return "", fmt.Errorf("update check-in: %w", err)
	}
	r.countsCache.Delete(eventID)
	return checkedInAtStr, nil
}

func mapEvent(id string, d map[string]any) Event {
	ev := Event{
		ID:                   id,
		Title:                fsutil.DefaultStr(fsutil.Str(d, "title"), "Untitled Event"),
		Description:          fsutil.Str(d, "description"),
		Category:             fsutil.DefaultStr(fsutil.Str(d, "category"), "Workshop"),
		Date:                 fsutil.ISO(d, "date"),
		Time:                 fsutil.Str(d, "time"),
		Venue:                fsutil.Str(d, "venue"),
		EventLink:            fsutil.Str(d, "eventLink"),
		FeedbackLink:         fsutil.Str(d, "feedbackLink"),
		BannerImage:          fsutil.Str(d, "bannerImage"),
		ListImage:            fsutil.Str(d, "listImage"),
		RegistrationDeadline: fsutil.ISO(d, "registrationDeadline"),
		SeatLimits:           d["seatLimits"],
		RegistrationOpen:     fsutil.Bool(d, "registrationOpen"),
		RegistrationLimit:    fsutil.Int(d, "registrationLimit"),
		RegistrationFee:      fsutil.Int(d, "registrationFee"),
	}
	if imgs, ok := d["highlightImages"].([]any); ok {
		ev.HighlightImages = imgs
	}
	if spk, ok := d["speakers"].([]any); ok {
		ev.Speakers = spk
	}
	if tl, ok := d["timeline"].([]any); ok {
		ev.Timeline = tl
	}
	return ev
}

func mapRegistration(id string, d map[string]any) Registration {
	return Registration{
		ID:           id,
		UserID:       fsutil.Str(d, "userId"),
		Name:         fsutil.Str(d, "name"),
		RollNo:       fsutil.Str(d, "rollNo"),
		Email:        fsutil.Str(d, "email"),
		Phone:        fsutil.Str(d, "phone"),
		Branch:       fsutil.Str(d, "branch"),
		YearOfStudy:  fsutil.Str(d, "yearOfStudy"),
		CheckedIn:    fsutil.Bool(d, "checkedIn"),
		CheckedInAt:  fsutil.ISO(d, "checkedInAt"),
		RegisteredAt: fsutil.ISO(d, "registeredAt"),
	}
}
