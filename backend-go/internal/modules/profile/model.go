package profile

// EventActivityItem represents non-sensitive event attendance history for profile views.
type EventActivityItem struct {
	EventID      string `json:"eventId"`
	EventTitle   string `json:"eventTitle"`
	Category     string `json:"category"`
	EventDate    string `json:"eventDate"`
	EventTime    string `json:"eventTime"`
	Venue        string `json:"venue"`
	BannerImage  string `json:"bannerImage,omitempty"`
	RegisteredAt string `json:"registeredAt,omitempty"`
	CheckedIn    bool   `json:"checkedIn"`
	CheckedInAt  string `json:"checkedInAt,omitempty"`
	Status       string `json:"status"` // attended | upcoming | missed | registered
}

// ActivityStats summarizes a user's participation metrics.
type ActivityStats struct {
	TotalRegistered int `json:"totalRegistered"`
	Attended        int `json:"attended"`
	Upcoming        int `json:"upcoming"`
	Missed          int `json:"missed"`
	AttendanceRate  int `json:"attendanceRate"`
}

// ActivityResponse is returned by /v1/profile/me/activity and public profile endpoints.
type ActivityResponse struct {
	Events []EventActivityItem `json:"events"`
	Stats  ActivityStats       `json:"stats"`
}

// PublicProfile excludes private fields (email, phone, rollNo).
type PublicProfile struct {
	UID            string   `json:"uid"`
	DisplayName    string   `json:"displayName"`
	Username       string   `json:"username"`
	Tagline        string   `json:"tagline,omitempty"`
	Bio            string   `json:"bio,omitempty"`
	PhotoURL       string   `json:"photoURL,omitempty"`
	Role           string   `json:"role"`
	Location       string   `json:"location,omitempty"`
	Branch         string   `json:"branch,omitempty"`
	YearOfStudy    string   `json:"yearOfStudy,omitempty"`
	GraduationYear string   `json:"graduationYear,omitempty"`
	Skills         []string `json:"skills,omitempty"`
	Interests      []string `json:"interests,omitempty"`
	LinkedIn       string   `json:"linkedin,omitempty"`
	GitHub         string   `json:"github,omitempty"`
	Portfolio      string   `json:"portfolio,omitempty"`
	Coins          int      `json:"coins"`
	ProblemsSolved int      `json:"studyProblemsSolved"`
	FollowersCount int      `json:"followersCount"`
	FollowingCount int      `json:"followingCount"`
	CreatedAt      string   `json:"createdAt"`
}
