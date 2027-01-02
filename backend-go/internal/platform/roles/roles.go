package roles

// Canonical RBAC role constants matching the Next.js frontend (`src/lib/roles.ts`).
const (
	SuperAdmin         = "super_admin"
	Admin              = "admin"
	EventAdmin         = "event_admin"
	CommunityModerator = "community_moderator"
	CommonPanel        = "common_panel"
	Panel              = "panel"
	ViewOnly           = "view_only"
	User               = "user"
)

// Reusable role groups for route middleware.
var (
	FullAdmin        = []string{SuperAdmin, Admin}
	EventManagers    = []string{SuperAdmin, Admin, EventAdmin}
	ContentManagers  = []string{SuperAdmin, Admin, CommunityModerator}
	ApplicationView  = []string{SuperAdmin, Admin, CommonPanel, Panel, ViewOnly}
	ApplicationWrite = []string{SuperAdmin, Admin, CommonPanel, Panel}
)
