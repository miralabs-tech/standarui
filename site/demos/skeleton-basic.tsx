import { Button } from "@standarui/react/button";
import { Skeleton, SkeletonBlock } from "@standarui/react/skeleton";
import { type ReactNode, useEffect, useState } from "react";

export function SkeletonBasic(): ReactNode {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const id = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(id);
  }, [loading]);

  return (
    <div data-demo="skeleton">
      <Skeleton
        loading={loading}
        label="Loading the account"
        placeholder={<SkeletonBlock lines={2} />}
      >
        {() => (
          <div>
            Ada Lovelace
            <br />
            ada@example.com
          </div>
        )}
      </Skeleton>
      <Button onClick={() => setLoading(true)}>Reload</Button>
    </div>
  );
}
