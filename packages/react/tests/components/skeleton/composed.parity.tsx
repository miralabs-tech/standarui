import { Skeleton } from "../../../src/components/skeleton/composed";
import {
  SkeletonBlock,
  SkeletonContent,
  SkeletonPlaceholder,
  SkeletonRoot,
  SkeletonStatus,
} from "../../../src/components/skeleton/skeleton";
import type { ParityCase } from "../../composed.harness";

export const parity: readonly ParityCase[] = [
  {
    name: "skeleton",
    composed: (
      <Skeleton id="ready" loading={false}>
        Ada
      </Skeleton>
    ),
    parts: (
      <SkeletonRoot id="ready" loading={false}>
        <SkeletonContent>Ada</SkeletonContent>
        <SkeletonPlaceholder />
      </SkeletonRoot>
    ),
  },
  {
    name: "skeleton",
    composed: (
      <Skeleton
        id="account"
        loading
        label="Loading the account"
        placeholder={<SkeletonBlock lines={2} />}
      >
        {() => "Ada"}
      </Skeleton>
    ),
    parts: (
      <SkeletonRoot id="account" loading label="Loading the account">
        <SkeletonContent>{() => "Ada"}</SkeletonContent>
        <SkeletonPlaceholder>
          <SkeletonBlock lines={2} />
        </SkeletonPlaceholder>
        <SkeletonStatus />
      </SkeletonRoot>
    ),
  },
  {
    name: "skeleton",
    composed: (
      <Skeleton
        id="styled"
        loading
        delay={0}
        label="Loading"
        placeholder={<SkeletonBlock shape="circle" />}
        parts={{ placeholder: { className: "stand-in" }, status: { className: "status" } }}
      />
    ),
    parts: (
      <SkeletonRoot id="styled" loading delay={0} label="Loading">
        <SkeletonContent />
        <SkeletonPlaceholder className="stand-in">
          <SkeletonBlock shape="circle" />
        </SkeletonPlaceholder>
        <SkeletonStatus className="status" />
      </SkeletonRoot>
    ),
  },
];
