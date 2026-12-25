import type { NormalizeProps } from "../../src/machine/prop-types";
import { createService } from "../../src/machine/service";
import type { Machine, MachineSchema, PropsInput, Service } from "../../src/machine/types";
import { createReactivityRoot } from "../../src/reactivity";
import { type PlainPropTypes, plainNormalizer } from "./node-harness";

export interface PageHarness<S extends MachineSchema, Api> {
  readonly service: Service<S>;
  api(): Api;
  setProps(next: PropsInput<S>): void;
}

export function startOnFakePage<S extends MachineSchema, Api>(
  machine: Machine<S>,
  connect: (service: Service<S>, normalize: NormalizeProps<PlainPropTypes>) => Api,
  initial: PropsInput<S>,
): PageHarness<S, Api> {
  let props = initial;
  const reactivity = createReactivityRoot();
  const doc = { defaultView: globalThis, addEventListener() {}, removeEventListener() {} };
  const node = {
    ownerDocument: doc,
    addEventListener() {},
    removeEventListener() {},
    hasPointerCapture: () => false,
    style: { getPropertyValue: () => "", setProperty() {}, removeProperty() {} },
  };
  const service = createService(machine, reactivity.adapter, {
    id: "p1",
    getRootNode: () => ({ ...doc, getElementById: () => node }) as unknown as Document,
    props: () => props,
  });
  service.start();

  return {
    service,
    api: (): Api => connect(service, plainNormalizer),
    setProps(next) {
      props = { ...props, ...next };
      reactivity.flush();
    },
  };
}
