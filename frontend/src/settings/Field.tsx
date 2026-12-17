/**
 * Labelled form field with an optional leading icon and a help / error line.
 *
 * Adapted to Preact from the FormField component of admin-one-react-tailwind (app/_components/FormField/index.tsx),
 * Copyright (c) 2019-current JustBoil.me, MIT License: https://github.com/justboil/admin-one-react-tailwind
 * Changes: Preact instead of React, the project's own Icon set and `am-input` styling, an error line, no Formik.
 * See THIRD_PARTY_NOTICES.md.
 */
import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "../components/Icon";

export function Field({ label, htmlFor, icon, help, error, children }: {
  label: string;
  htmlFor: string;
  icon?: IconName;
  help?: ComponentChildren;
  error?: string | null;
  /** the control; give it `class={fieldClass(!!icon)}` and `id={htmlFor}` */
  children: ComponentChildren;
}) {
  return (
    <div class="st2-field min-w-0">
      <label class="am-label" for={htmlFor}>{label}</label>
      <div class="relative">
        {children}
        {icon && <Icon name={icon} size="0.95rem" class="pointer-events-none absolute top-1/2 left-9 -translate-y-1/2 text-(color:--text-muted)" />}
      </div>
      {error ? <div class="mt-2 text-10 text-bad" role="alert">{error}</div>
        : help ? <div class="mt-2 text-10 text-(color:--text-muted)">{help}</div> : null}
    </div>
  );
}

export const fieldClass = (withIcon: boolean) => `am-input h-30 w-full py-0 text-12 ${withIcon ? "pl-30" : ""}`;
