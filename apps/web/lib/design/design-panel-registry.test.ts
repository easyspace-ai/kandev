import { describe, expect, it } from "vitest";
import {
  DESIGN_PPT_PANELS_ENABLED,
  DESIGN_PROJECT_KIND,
  DESIGN_SIMPLE_TAB_ORDER,
  designPptPanelsVisible,
  designSimpleTabOrder,
} from "./design-panel-registry";

describe("designSimpleTabOrder", () => {
  it("returns core tabs for website projects", () => {
    expect(designSimpleTabOrder("website")).toEqual(["files", "changes", "browser", "data"]);
    expect(designSimpleTabOrder()).toEqual(DESIGN_SIMPLE_TAB_ORDER);
  });

  it("omits PPT tabs while DESIGN_PPT_PANELS_ENABLED is false", () => {
    expect(DESIGN_PPT_PANELS_ENABLED).toBe(false);
    expect(designSimpleTabOrder(DESIGN_PROJECT_KIND.ppt)).toEqual(DESIGN_SIMPLE_TAB_ORDER);
    expect(designPptPanelsVisible(DESIGN_PROJECT_KIND.ppt)).toBe(false);
  });
});
