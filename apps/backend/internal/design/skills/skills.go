// Package skills provides design-specific skill injection hooks (Phase 4).
package skills

// DirName is the relative skills directory under the Kandev home for design tasks.
const DirName = "design-skills"

// DefaultSkillIDs lists built-in design skill slugs materialized at setup.
var DefaultSkillIDs = []string{
	"website-layout",
	"component-spec",
	"ecommerce-dashboard",
	"design-workflow",
}
