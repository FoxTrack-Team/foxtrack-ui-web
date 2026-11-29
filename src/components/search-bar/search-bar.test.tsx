import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SettingsProvider } from "@/providers/settings-provider";

import { SearchBar } from "./index";

describe("SearchBar", () => {
  it("renders search input and calls onChange and clear", () => {
    const onChange = vi.fn();
    render(
      <SettingsProvider>
        <SearchBar placeholder="Search tasks..." value="milk" onChange={onChange} />
      </SettingsProvider>,
    );

    const input = screen.getByRole("searchbox", { name: "Search tasks..." });
    expect(input).toHaveValue("milk");

    fireEvent.change(input, { target: { value: "bread" } });
    expect(onChange).toHaveBeenCalledWith("bread");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onChange).toHaveBeenCalledWith("");
  });
});
