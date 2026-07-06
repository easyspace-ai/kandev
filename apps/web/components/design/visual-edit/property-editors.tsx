"use client";

import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { Textarea } from "@kandev/ui/textarea";

export function PropertyEditors({
  text,
  color,
  fontSize,
  padding,
  showText,
  textBlocked,
  onTextChange,
  onColorChange,
  onFontSizeChange,
  onPaddingChange,
}: {
  text: string;
  color: string;
  fontSize: string;
  padding: string;
  showText: boolean;
  textBlocked: boolean;
  onTextChange: (v: string) => void;
  onColorChange: (v: string) => void;
  onFontSizeChange: (v: string) => void;
  onPaddingChange: (v: string) => void;
}) {
  return (
    <>
      {showText && (
        <div className="space-y-1.5">
          <Label className="text-xs">Text</Label>
          <Textarea
            className="min-h-[72px] text-xs"
            value={text}
            disabled={textBlocked}
            onChange={(e) => onTextChange(e.target.value)}
          />
        </div>
      )}
      <div className="space-y-1.5">
        <Label className="text-xs">Color</Label>
        <Input
          className="h-8 text-xs"
          value={color}
          onChange={(e) => onColorChange(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Font size</Label>
        <Input
          className="h-8 text-xs"
          value={fontSize}
          onChange={(e) => onFontSizeChange(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Padding top</Label>
        <Input
          className="h-8 text-xs"
          value={padding}
          onChange={(e) => onPaddingChange(e.target.value)}
        />
      </div>
    </>
  );
}
