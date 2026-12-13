import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import { TagInput, type TagOption } from "../app/components/form/TagInput";

let activeRoot: Root | null = null;
let activeContainer: HTMLDivElement | null = null;

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  );
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

async function renderNode(element: React.ReactElement): Promise<void> {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = document.createElement("div");
  document.body.appendChild(activeContainer);
  activeRoot = createRoot(activeContainer);
  await act(async () => {
    activeRoot?.render(element);
  });
}

afterEach(async () => {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = null;
});

const SAMPLE_TAGS: TagOption[] = [
  { id: 1, name: "Python", slug: "python" },
  { id: 2, name: "AsyncIO", slug: "asyncio" },
  { id: 3, name: "Routing", slug: "routing" },
  { id: 4, name: "ORM", slug: "orm" },
  { id: 5, name: "Testing", slug: "testing" },
  { id: 6, name: "Caching", slug: "caching" },
];

describe("TagInput component", () => {
  it("contains zero direct fetch calls or hardcoded API endpoints", () => {
    const sourcePath = path.resolve(
      process.cwd(),
      "app/components/form/TagInput.tsx",
    );
    const source = fs.readFileSync(sourcePath, "utf8");
    assert.equal(/\bfetch\s*\(/.test(source), false);
    assert.equal(/\/api\//.test(source), false);
    assert.equal(/axios/i.test(source), false);
  });

  it("selects database tags, enforces a max of 5 tags, creates tags via callback, and removes tags", async () => {
    const createdNames: string[] = [];

    function Harness() {
      const [selected, setSelected] = useState<TagOption[]>(SAMPLE_TAGS.slice(0, 4));
      const [query, setQuery] = useState("");
      const filtered = SAMPLE_TAGS.filter((item) =>
        item.name.toLowerCase().includes(query.trim().toLowerCase()),
      );

      return (
        <TagInput
          label="Tags"
          name="tag_ids"
          value={selected}
          onChange={setSelected}
          suggestions={filtered}
          query={query}
          onQueryChange={setQuery}
          maxTags={5}
          onCreateTag={async (name) => {
            createdNames.push(name);
            return { id: 99, name, slug: name.toLowerCase() };
          }}
        />
      );
    }

    await renderNode(<Harness />);
    assert.match(document.body.textContent ?? "", /4\/5 tags/);

    const input = document.querySelector<HTMLInputElement>("input[role='combobox']");
    assert.ok(input);
    assert.equal(input.disabled, false);

    // Focus opens suggestions for unselected tags (#5 Testing, #6 Caching)
    await act(async () => {
      input.focus();
    });

    const testingOption = Array.from(
      document.querySelectorAll<HTMLButtonElement>("[role='option']"),
    ).find((btn) => btn.textContent?.includes("Testing"));
    assert.ok(testingOption);

    await act(async () => {
      testingOption.click();
    });

    // At 5/5: input becomes disabled, limit message renders, 6th selection impossible
    assert.match(document.body.textContent ?? "", /5\/5 tags/);
    assert.match(document.body.textContent ?? "", /Maximum of 5 tags selected/);
    assert.equal(
      document.querySelector<HTMLInputElement>("input[role='combobox']")?.disabled,
      true,
    );
    assert.equal(document.querySelectorAll("[data-selected-tag]").length, 5);

    // Remove one tag -> drops to 4/5 and allows creating a tag via onCreateTag hook callback
    const removeBtn = document.querySelector<HTMLButtonElement>(
      "button[aria-label='Remove Testing']",
    );
    assert.ok(removeBtn);
    await act(async () => {
      removeBtn.click();
    });
    assert.match(document.body.textContent ?? "", /4\/5 tags/);

    const enabledInput = document.querySelector<HTMLInputElement>("input[role='combobox']");
    assert.ok(enabledInput);
    assert.equal(enabledInput.disabled, false);

    await act(async () => {
      enabledInput.focus();
      setNativeInputValue(enabledInput, "Deployment");
    });

    const createBtn = Array.from(document.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Create & add"),
    );
    assert.ok(createBtn);
    await act(async () => {
      createBtn.click();
    });

    assert.deepEqual(createdNames, ["Deployment"]);
    assert.match(document.body.textContent ?? "", /5\/5 tags/);
  });
});
