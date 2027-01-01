package events

// Event represents a public event document stored in Firestore `events/{id}`.
type Event struct {
	ID                   string `json:"id"`
	Title                string `json:"title"`
	Description          string `json:"description"`
	Category             string `json:"category"`
	Date                 string `json:"date"`
	Time                 string `json:"time"`
	Venue                string `json:"venue"`
	EventLink            string `json:"eventLink,omitempty"`
	FeedbackLink         string `json:"feedbackLink,omitempty"`
	BannerImage          string `json:"bannerImage,omitempty"`
	ListImage            string `json:"listImage,omitempty"`
	HighlightImages      []any  `json:"highlightImages,omitempty"`
	Speakers             []any  `json:"speakers,omitempty"`
	Timeline             []any  `json:"timeline,omitempty"`
	SeatLimits           any    `json:"seatLimits,omitempty"`
	RegistrationDeadline string `json:"registrationDeadline,omitempty"`
	RegistrationOpen     bool   `json:"registrationOpen"`
	RegistrationLimit    int    `json:"registrationLimit"`
	RegistrationFee      int    `json:"registrationFee"`
}

// UpsertEventRequest validates fields for creating or updating an event.
type UpsertEventRequest struct {
	Title             string `json:"title"`
	Description       string `json:"description"`
	Category          string `json:"category"`
	Date              string `json:"date"`
	Time              string `json:"time"`
	Venue             string `json:"venue"`
	EventLink         string `json:"eventLink,omitempty"`
	FeedbackLink      string `json:"feedbackLink,omitempty"`
	BannerImage       string `json:"bannerImage,omitempty"`
	ListImage         string `json:"listImage,omitempty"`
	RegistrationOpen  bool   `json:"registrationOpen"`
	RegistrationLimit int    `json:"registrationLimit"`
	RegistrationFee   int    `json:"registrationFee"`
}

// EventWithStats enriches Event with live registration & check-in totals for admin views.
type EventWithStats struct {
	Event
	RegistrationCount int `json:"registrationCount"`
	CheckedInCount    int `json:"checkedInCount"`
}

// Registration represents an attendee doc in `events/{id}/registrations/{regId}`.
type Registration struct {
	ID           string `json:"id"`
	UserID       string `json:"userId,omitempty"`
	Name         string `json:"name"`
	RollNo       string `json:"rollNo"`
	Email        string `json:"email"`
	Phone        string `json:"phone"`
	Branch       string `json:"branch"`
	YearOfStudy  string `json:"yearOfStudy"`
	CheckedIn    bool   `json:"checkedIn"`
	CheckedInAt  string `json:"checkedInAt,omitempty"`
	RegisteredAt string `json:"registeredAt,omitempty"`
}

// CheckInRequest toggles attendance status for a single registration.
type CheckInRequest struct {
	CheckedIn bool `json:"checkedIn"`
}
