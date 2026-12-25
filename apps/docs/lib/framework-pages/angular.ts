import type { FrameworkPageContent } from "./types";

export const angular: FrameworkPageContent = {
  catches: [
    {
      body: "Angular 20 deprecated the structural directives. `@if` and `@for` are built in, need no import, and `@for` won’t compile without `track`.",
      rules: {
        eslint: "@angular-eslint/template/prefer-control-flow",
      },
      title: "`*ngIf` and `*ngFor`",
    },
    {
      body: "`inject()` works in fields, functions and base classes, and keeps its type. Angular’s style guide prefers it to constructor parameters.",
      rules: {
        eslint: "@angular-eslint/prefer-inject",
      },
      title: "Dependencies in the constructor",
    },
    {
      body: "`(click)` on a `<div>` does nothing for someone on a keyboard. Use a `<button>`, or add the focus and key handler it’s missing.",
      rules: {
        eslint: "@angular-eslint/template/click-events-have-key-events",
      },
      title: "A click handler with no keyboard equivalent",
    },
    {
      body: "Two-way binding is `[(ngModel)]`. Written `([ngModel])`, it’s an output with an odd name, and the form never updates.",
      rules: {
        eslint: "@angular-eslint/template/banana-in-box",
      },
      title: "`([ngModel])`, inside out",
    },
    {
      body: "Without `implements OnInit`, nothing checks the spelling. `ngOninit()` is a method nobody calls.",
      rules: {
        eslint: "@angular-eslint/use-lifecycle-interface",
      },
      title: "A lifecycle hook with no interface",
    },
    {
      body: "Angular doesn’t wait for an async `ngOnInit`. The template renders first, and an error inside it is an unhandled rejection.",
      rules: {
        eslint: "@angular-eslint/no-async-lifecycle-method",
      },
      title: "An async lifecycle method",
    },
    {
      body: 'An output called `onSelect` reads as `(onSelect)="onSelect()"`. Angular’s docs say to name the event: `select`, or `userSelected`.',
      rules: {
        eslint: "@angular-eslint/no-output-on-prefix",
      },
      title: "Outputs named like handlers",
    },
    {
      body: "Without `alt`, a screen reader reads out the file name or says nothing.",
      rules: {
        eslint: "@angular-eslint/template/alt-text",
      },
      title: "An image with no `alt`",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Angular 22",
  },
  example: {
    code: `import { NgFor, NgIf } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";

import { UserService } from "./user.service";

@Component({
  imports: [NgFor, NgIf],
  selector: "user-list",
  template: \`
    <div *ngIf="users.length != 0" (click)="onSelect.emit()">
      <img *ngFor="let user of users" [src]="user.avatar" />
      <button>Refresh</button>
    </div>
  \`,
})
export class UserList {
  @Input("list") users = [];
  @Output() onSelect = new EventEmitter();

  constructor(private userService: UserService) {}

  ngOnInit() {
    this.users = this.userService.users;
  }
}
`,
    dependencies: ["@angular/core", "@angular/common"],
    lang: "ts",
    path: "src/app/user-list.component.ts",
    presets: ["angular"],
    support: {
      "src/app/user.service.ts": `export class UserService {
  public readonly users = [];
}
`,
    },
  },
  faqs: [
    {
      answer:
        "`angular-eslint`, the packages Angular’s own docs point to: one for components and services, one for templates, and the template parser. `init` installs all three.",
      question: "Which plugins does the Angular preset use?",
    },
    {
      answer:
        "`ng lint` needs `angular-eslint`’s builder, which you add with `ng add angular-eslint`. Ultracite writes a normal `eslint.config.mjs`, so `ultracite check` runs without the builder, and `ng lint` reads the same file if you have it.",
      question: "Does the preset work with ng lint?",
    },
    {
      answer:
        "Angular’s style guide dropped the `Component` suffix in version 20: `UserProfile`, in `user-profile.ts`. The preset still has `@angular-eslint/component-class-suffix` and `directive-class-suffix` on. If you follow the new guide, turn both off in `eslint.config.mjs`.",
      question: "Why does the preset ask for UserListComponent?",
    },
    {
      answer:
        "No. Oxlint’s and Biome’s Angular presets only turn one rule off, the one that would break injection. Neither has rules for components or templates, so ESLint is the linter for Angular.",
      question: "Do Oxlint or Biome have Angular rules?",
    },
  ],
  headline: "Angular lint rules for classes and templates",
  intro:
    "Of the three linters, only ESLint has rules for Angular’s components and templates. This sets up {eslint} of them from `angular-eslint`, over strict TypeScript rules. Oxlint and Biome lint the TypeScript, and leave alone the imports injection needs.",
  linters: {
    eslint: {
      headline: "ESLint for Angular, templates too",
      highlights: [
        {
          body: "Nearly half the rules read templates, in `.html` files and in the `template` of a component. Accessibility, `===`, control flow and `ngSrc` are all checked there.",
          title: "Inline and external templates",
        },
        {
          body: "`if (this.isAdmin)` is always true when `isAdmin` is a signal. The rule that knows needs types, so it’s one of six in the type-aware add-on.",
          title: "Signals you forgot to call",
        },
        {
          body: "Constructor injection needs the class at runtime, and `import type` erases it. The preset turns `consistent-type-imports` off so a fix can’t break your app.",
          title: "Imports injection needs",
        },
      ],
      intro:
        "{rules} rules from `angular-eslint`, for classes and templates both. It moves you to `inject()` and `@if`, checks accessibility, and leaves alone the imports that dependency injection needs.",
    },
  },
  metaDescription:
    "A strict ESLint flat config for Angular 22: {eslint} angular-eslint rules for components and templates, from inject() and @if to accessibility.",
  metaTitle: "ESLint config for Angular 22 | Ultracite",
  reading: [
    {
      description:
        "What `import type` leaves out of the build, and when that breaks something.",
      href: "/research/type-imports",
      title: "Type-only imports",
    },
    {
      description:
        "Which accessibility problems show up in the source, and which need a person.",
      href: "/research/accessibility",
      title: "Accessibility and linters",
    },
  ],
  related: ["nestjs", "jest", "playwright"],
  sources: [
    {
      title: "Angular: Style guide",
      url: "https://angular.dev/style-guide",
    },
    {
      title: "Angular: ng lint",
      url: "https://angular.dev/cli/lint",
    },
    {
      title: "Angular: Custom events with outputs",
      url: "https://angular.dev/guide/components/outputs",
    },
    {
      title: "Angular: NgIf",
      url: "https://angular.dev/api/common/NgIf",
    },
    {
      title: "Angular: Accessibility",
      url: "https://angular.dev/best-practices/a11y",
    },
    {
      title: "angular-eslint",
      url: "https://github.com/angular-eslint/angular-eslint",
    },
  ],
};
