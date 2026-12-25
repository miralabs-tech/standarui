import { ButtonRoot } from "../../../src/components/button/button";
import {
  CommandPaletteContent,
  CommandPaletteControl,
  CommandPaletteEmpty,
  CommandPaletteFooter,
  CommandPaletteItem,
  CommandPaletteItemGroup,
  CommandPaletteItemGroupLabel,
  CommandPaletteItems,
  CommandPaletteItemText,
  CommandPaletteList,
  CommandPaletteRoot,
} from "../../../src/components/command-palette/command-palette";
import {
  CommandPalette,
  type CommandPaletteEntry,
} from "../../../src/components/command-palette/composed";
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogPortal,
  DialogPositioner,
  DialogRoot,
  DialogTrigger,
} from "../../../src/components/dialog/dialog";
import { OFF, type ParityCase } from "../../composed.harness";

const BARE: readonly CommandPaletteEntry[] = [{ value: "new", label: "New file" }];

const GROUPED: readonly CommandPaletteEntry[] = [
  {
    id: "files",
    label: "Files",
    options: [{ value: "report", label: "report.pdf", secondaryLabel: "Show in folder" }],
  },
];

export const parity: readonly ParityCase[] = [
  {
    name: "command-palette",
    composed: (
      <CommandPalette id="commands" defaultOpen parts={OFF} label="Commands" options={BARE} />
    ),
    parts: (
      <DialogRoot id="commands" defaultOpen label="Commands">
        <DialogPortal disabled>
          <DialogBackdrop />
          <CommandPaletteRoot id="commands" label="Commands" options={BARE}>
            <DialogPositioner>
              <DialogContent render={<CommandPaletteContent />}>
                <CommandPaletteControl />
                <CommandPaletteList>
                  <CommandPaletteItems>
                    {() => (
                      <CommandPaletteItem value="new">
                        <CommandPaletteItemText>New file</CommandPaletteItemText>
                      </CommandPaletteItem>
                    )}
                  </CommandPaletteItems>
                </CommandPaletteList>
                <CommandPaletteEmpty>No results</CommandPaletteEmpty>
              </DialogContent>
            </DialogPositioner>
          </CommandPaletteRoot>
        </DialogPortal>
      </DialogRoot>
    ),
  },
  {
    name: "command-palette",
    composed: (
      <CommandPalette
        id="files"
        defaultOpen
        label="Commands"
        options={GROUPED}
        closeLabel="Close"
        footer="Alt+Enter"
        trigger={<ButtonRoot />}
        parts={{ ...OFF, control: { className: "x" } }}
      />
    ),
    parts: (
      <DialogRoot id="files" defaultOpen label="Commands">
        <DialogTrigger render={<ButtonRoot />} />
        <DialogPortal disabled>
          <DialogBackdrop />
          <CommandPaletteRoot id="files" label="Commands" options={GROUPED}>
            <DialogPositioner>
              <DialogContent render={<CommandPaletteContent />}>
                <CommandPaletteControl className="x" />
                <DialogCloseTrigger aria-label="Close" />
                <CommandPaletteList>
                  <CommandPaletteItems>
                    {() => (
                      <CommandPaletteItemGroup id="files">
                        <CommandPaletteItemGroupLabel>Files</CommandPaletteItemGroupLabel>
                        <CommandPaletteItem value="report">
                          <CommandPaletteItemText>report.pdf</CommandPaletteItemText>
                        </CommandPaletteItem>
                      </CommandPaletteItemGroup>
                    )}
                  </CommandPaletteItems>
                </CommandPaletteList>
                <CommandPaletteEmpty>No results</CommandPaletteEmpty>
                <CommandPaletteFooter>Alt+Enter</CommandPaletteFooter>
              </DialogContent>
            </DialogPositioner>
          </CommandPaletteRoot>
        </DialogPortal>
      </DialogRoot>
    ),
  },
];
