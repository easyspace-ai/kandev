"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@kandev/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@kandev/ui/card";
import { Checkbox } from "@kandev/ui/checkbox";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { Textarea } from "@kandev/ui/textarea";
import { useAppStore } from "@/components/state-provider";
import { ProfileMcpConfigCard } from "@/app/settings/agents/[agentId]/profile-mcp-config-card";
import { listSkills } from "@/lib/api/domains/office-api";
import {
  getDesignAgent,
  parseJsonStringArray,
  patchDesignAgent,
  stringifyJsonStringArray,
  type DesignAgentProfile,
} from "@/lib/design/design-agents-api";
import type { Skill } from "@/lib/state/slices/office/types";
import { DesignAgentDetailHeader } from "./design-agent-detail-header";

const BUNDLED_DESIGN_SKILLS: Array<{ slug: string; name: string }> = [
  { slug: "website-layout", name: "Website Layout" },
  { slug: "component-spec", name: "Component Spec" },
  { slug: "design-workflow", name: "Design Workflow" },
  { slug: "ecommerce-dashboard", name: "Ecommerce Dashboard" },
];

type ProfileDraft = {
  name: string;
  customPrompt: string;
  skillIds: string[];
  desiredSlugs: string[];
};

function toDraft(agent: DesignAgentProfile): ProfileDraft {
  return {
    name: agent.name,
    customPrompt: agent.custom_prompt ?? "",
    skillIds: parseJsonStringArray(agent.skill_ids),
    desiredSlugs: parseJsonStringArray(agent.desired_skills),
  };
}

function mergeSkillOptions(
  officeSkills: Skill[],
): Array<{ id: string; slug: string; name: string; isSystem?: boolean }> {
  const bySlug = new Map<string, { id: string; slug: string; name: string; isSystem?: boolean }>();
  for (const skill of officeSkills) {
    bySlug.set(skill.slug, {
      id: skill.id,
      slug: skill.slug,
      name: skill.name,
      isSystem: skill.isSystem,
    });
  }
  for (const bundled of BUNDLED_DESIGN_SKILLS) {
    if (!bySlug.has(bundled.slug)) {
      bySlug.set(bundled.slug, { id: bundled.slug, slug: bundled.slug, name: bundled.name });
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function useDesignAgentSkills(workspaceId: string | null) {
  const [skills, setSkills] = useState<Skill[]>([]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    listSkills(workspaceId)
      .then((res) => {
        if (!cancelled) setSkills(res.skills ?? []);
      })
      .catch(() => {
        if (!cancelled) setSkills([]);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  return useMemo(() => mergeSkillOptions(skills), [skills]);
}

function useDesignAgentDetail(profileId: string) {
  const workspaceId = useAppStore((s) => s.workspaces.activeId);
  const [agent, setAgent] = useState<DesignAgentProfile | null>(null);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [savedDraft, setSavedDraft] = useState<ProfileDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const skillOptions = useDesignAgentSkills(workspaceId);

  const loadAgent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDesignAgent(profileId);
      const nextDraft = toDraft(res.agent);
      setAgent(res.agent);
      setDraft(nextDraft);
      setSavedDraft(nextDraft);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load design agent");
      setAgent(null);
      setDraft(null);
      setSavedDraft(null);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    void loadAgent();
  }, [loadAgent]);

  const isDirty = useMemo(() => {
    if (!draft || !savedDraft) return false;
    return (
      draft.name !== savedDraft.name ||
      draft.customPrompt !== savedDraft.customPrompt ||
      stringifyJsonStringArray(draft.skillIds) !== stringifyJsonStringArray(savedDraft.skillIds) ||
      stringifyJsonStringArray(draft.desiredSlugs) !==
        stringifyJsonStringArray(savedDraft.desiredSlugs)
    );
  }, [draft, savedDraft]);

  const toggleSkill = useCallback((option: { id: string; slug: string }) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const selected = prev.skillIds.includes(option.id) || prev.desiredSlugs.includes(option.slug);
      return {
        ...prev,
        skillIds: selected
          ? prev.skillIds.filter((id) => id !== option.id)
          : [...prev.skillIds, option.id],
        desiredSlugs: selected
          ? prev.desiredSlugs.filter((slug) => slug !== option.slug)
          : [...prev.desiredSlugs, option.slug],
      };
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (!draft?.name.trim()) {
      toast.error("Agent name is required");
      return;
    }
    setSaving(true);
    try {
      const res = await patchDesignAgent(profileId, {
        name: draft.name.trim(),
        custom_prompt: draft.customPrompt,
        skill_ids: stringifyJsonStringArray(draft.skillIds),
        desired_skills: stringifyJsonStringArray(draft.desiredSlugs),
      });
      const nextDraft = toDraft(res.agent);
      setAgent(res.agent);
      setDraft(nextDraft);
      setSavedDraft(nextDraft);
      toast.success("Design agent updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save design agent");
    } finally {
      setSaving(false);
    }
  }, [draft, profileId]);

  return {
    agent,
    draft,
    setDraft,
    skillOptions,
    loading,
    saving,
    isDirty,
    toggleSkill,
    handleSave,
  };
}

type DesignAgentProfileCardProps = {
  draft: ProfileDraft;
  onDraftChange: (patch: Partial<ProfileDraft>) => void;
};

function DesignAgentProfileCard({ draft, onDraftChange }: DesignAgentProfileCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Profile</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="design-agent-name">Name</Label>
          <Input
            id="design-agent-name"
            value={draft.name}
            onChange={(event) => onDraftChange({ name: event.target.value })}
            data-testid="design-agent-name"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="design-agent-prompt">Description / custom prompt</Label>
          <Textarea
            id="design-agent-prompt"
            value={draft.customPrompt}
            onChange={(event) => onDraftChange({ customPrompt: event.target.value })}
            className="min-h-[120px]"
            data-testid="design-agent-custom-prompt"
          />
        </div>
      </CardContent>
    </Card>
  );
}

type DesignAgentSkillsCardProps = {
  draft: ProfileDraft;
  skillOptions: Array<{ id: string; slug: string; name: string; isSystem?: boolean }>;
  onToggleSkill: (option: { id: string; slug: string }) => void;
};

function DesignAgentSkillsCard({ draft, skillOptions, onToggleSkill }: DesignAgentSkillsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Skills</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Skills injected into this design agent at session start. Bundled design skills are always
          listed; workspace skills from Office sync when available.
        </p>
        <div className="space-y-1.5">
          {skillOptions.map((option) => {
            const selected =
              draft.skillIds.includes(option.id) || draft.desiredSlugs.includes(option.slug);
            return (
              <label
                key={option.slug}
                data-testid={`design-agent-skill-${option.slug}`}
                className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-accent/50 cursor-pointer"
              >
                <Checkbox
                  checked={selected}
                  onCheckedChange={() => onToggleSkill(option)}
                  className="cursor-pointer"
                />
                <span className="text-sm">{option.name}</span>
                {option.isSystem ? (
                  <Badge variant="outline" className="text-[10px] text-muted-foreground">
                    System
                  </Badge>
                ) : null}
              </label>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

type DesignAgentDetailPageProps = {
  profileId: string;
};

export function DesignAgentDetailPage({ profileId }: DesignAgentDetailPageProps) {
  const {
    agent,
    draft,
    setDraft,
    skillOptions,
    loading,
    saving,
    isDirty,
    toggleSkill,
    handleSave,
  } = useDesignAgentDetail(profileId);

  if (loading) {
    return <p className="p-6 text-sm text-muted-foreground">Loading agent…</p>;
  }

  if (!agent || !draft) {
    return (
      <div className="p-6 space-y-3">
        <DesignAgentDetailHeader isMissing onSave={() => {}} saving={false} isDirty={false} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4" data-testid="design-agent-detail">
      <DesignAgentDetailHeader
        agent={agent}
        isDirty={isDirty}
        saving={saving}
        onSave={() => void handleSave()}
      />
      <DesignAgentProfileCard
        draft={draft}
        onDraftChange={(patch) => setDraft((prev) => prev && { ...prev, ...patch })}
      />
      <DesignAgentSkillsCard
        draft={draft}
        skillOptions={skillOptions}
        onToggleSkill={toggleSkill}
      />
      <ProfileMcpConfigCard
        profileId={profileId}
        supportsMcp
        cliPassthrough
        mcpInjection="Whale CLI passthrough (--mcp-config)"
        onToastError={(error) =>
          toast.error(error instanceof Error ? error.message : "Failed to update MCP config")
        }
      />
    </div>
  );
}
