package agents

import (
	"context"
	_ "embed"
	"time"

	"github.com/kandev/kandev/internal/agent/mcpconfig"
	"github.com/kandev/kandev/internal/agent/usage"
	"github.com/kandev/kandev/pkg/agent"
)

//go:embed logos/whale_acp_light.svg
var whaleACPLogoLight []byte

//go:embed logos/whale_acp_dark.svg
var whaleACPLogoDark []byte

// WhaleACPAgentID is the registry key and agents.name value in agent settings.
const WhaleACPAgentID = "whale-acp"

var (
	_ Agent             = (*WhaleACP)(nil)
	_ PassthroughAgent  = (*WhaleACP)(nil)
	_ InferenceAgent    = (*WhaleACP)(nil)
	_ NativeBinaryAgent = (*WhaleACP)(nil)
)

// WhaleACP implements Agent for the bundled Whale CLI via the whale-acp ACP adapter.
type WhaleACP struct {
	StandardPassthrough
}

func NewWhaleACP() *WhaleACP {
	return &WhaleACP{
		StandardPassthrough: StandardPassthrough{
			PermSettings: emptyPermSettings,
			Cfg: PassthroughConfig{
				Supported:      true,
				Label:          "CLI Passthrough",
				Description:    "Show terminal directly instead of chat interface",
				PassthroughCmd: NewCommand(WhaleACPAgentID),
				ModelFlag:      NewParam("--model", "{model}"),
				IdleTimeout:    3 * time.Second,
				BufferMaxBytes: DefaultBufferMaxBytes,
				MCPStrategy:    mcpconfig.WhaleStrategy{},
			},
		},
	}
}

func (a *WhaleACP) ID() string          { return WhaleACPAgentID }
func (a *WhaleACP) Name() string        { return "Whale ACP Agent" }
func (a *WhaleACP) DisplayName() string { return "Whale" }
func (a *WhaleACP) Description() string {
	return "Bundled Whale coding agent using the ACP protocol via whale-acp."
}
func (a *WhaleACP) Enabled() bool     { return true }
func (a *WhaleACP) DisplayOrder() int { return 1 }

func (a *WhaleACP) Logo(v LogoVariant) []byte {
	if v == LogoDark {
		return whaleACPLogoDark
	}
	return whaleACPLogoLight
}

func (a *WhaleACP) IsInstalled(ctx context.Context) (*DiscoveryResult, error) {
	result, err := Detect(ctx, WithCommand(WhaleACPAgentID))
	if err != nil {
		return result, err
	}
	result.SupportsMCP = true
	result.Capabilities = DiscoveryCapabilities{
		SupportsSessionResume: false,
	}
	return result, nil
}

func (a *WhaleACP) NativeBinaryName() string { return WhaleACPAgentID }

func (a *WhaleACP) BuildCommand(opts CommandOptions) Command {
	if opts.PreferNativeBinary {
		return Cmd(WhaleACPAgentID).Build()
	}
	return Cmd(WhaleACPAgentID).Build()
}

func (a *WhaleACP) Runtime() *RuntimeConfig {
	return &RuntimeConfig{
		Cmd:        Cmd(WhaleACPAgentID).Build(),
		WorkingDir: "{workspace}",
		// DEEPSEEK_API_KEY is injected via agent profile env_vars (secret binding),
		// same as pi-acp and other ACP agents — not via RequiredEnv/credsMgr.
		// WHALE_BIN is resolved by whale-acp from sibling bin/whale or PATH.
		// prepare-desktop-runtime.sh must ship whale next to whale-acp.
		Env:                map[string]string{"WHALE_HOME": ".whale"},
		ResourceLimits:     ResourceLimits{MemoryMB: 4096, CPUCores: 2.0, Timeout: time.Hour},
		Protocol:           agent.ProtocolACP,
		ProjectSkillDir:    ".whale/skills",
		UserSkillDir:       ".whale/skills",
		ProjectMCPStrategy: mcpconfig.WhaleStrategy{},
		SessionConfig: SessionConfig{
			NativeSessionResume: false,
		},
	}
}

func (a *WhaleACP) RemoteAuth() *RemoteAuth { return nil }

func (a *WhaleACP) InstallScript() string { return "" }

func (a *WhaleACP) PermissionSettings() map[string]PermissionSetting {
	return emptyPermSettings
}

func (a *WhaleACP) InferenceConfig() *InferenceConfig {
	return &InferenceConfig{
		Supported: true,
		Command:   NewCommand(WhaleACPAgentID),
	}
}

func (a *WhaleACP) BillingType() usage.BillingType { return defaultBillingType() }
