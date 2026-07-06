"use client";

import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@kandev/ui/card";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";

type ProfileDetailsCardProps = {
  name: string;
  onNameChange: (v: string) => void;
};

export function ProfileDetailsCard({ name, onNameChange }: ProfileDetailsCardProps) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("settings.profileEdit.profileDetails")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="profile-name">{t("settings.profileEdit.name")}</Label>
          <Input id="profile-name" value={name} onChange={(e) => onNameChange(e.target.value)} />
        </div>
      </CardContent>
    </Card>
  );
}
