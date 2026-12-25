import type { FrameworkPageContent } from "./types";

export const nestjs: FrameworkPageContent = {
  catches: [
    {
      body: '`@Get("/:userId")` with `@Param("id")` compiles, starts and hands your handler `undefined`.',
      rules: {
        eslint:
          "@darraghor/nestjs-typed/param-decorator-name-matches-route-param",
      },
      title: "A `@Param` the route doesn’t have",
    },
    {
      body: "With `whitelist: true`, the validation pipe strips any property that has no validator. The field you added to the DTO just never arrives.",
      rules: {
        eslint: "@darraghor/nestjs-typed/all-properties-are-whitelisted",
      },
      title: "A DTO property with no validator",
    },
    {
      body: "`@ValidateNested()` on an array needs `{ each: true }` to validate the items in it.",
      rules: {
        eslint:
          "@darraghor/nestjs-typed/validate-nested-of-array-should-set-each",
      },
      title: "An array whose items aren’t validated",
    },
    {
      body: "Every route is public until a guard says otherwise. The rule asks for `@UseGuards()` on the method or its controller, so an open endpoint is a decision.",
      rules: {
        eslint: "@darraghor/nestjs-typed/api-methods-should-be-guarded",
      },
      title: "An endpoint with no guard",
    },
    {
      body: "A provider that no module lists compiles, and Nest refuses to start. The rule reports it in your editor.",
      rules: {
        eslint: "@darraghor/nestjs-typed/injectable-should-be-provided",
      },
      title: "A provider missing from its module",
    },
    {
      body: "`forbidUnknownValues` rejects objects `class-validator` knows nothing about. Turned off, they pass unchecked.",
      rules: {
        eslint:
          "@darraghor/nestjs-typed/validation-pipe-should-use-forbid-unknown",
      },
      title: "A validation pipe that lets unknown objects in",
    },
    {
      body: "Swagger can’t read your return type. Without `@ApiResponse`, the docs say 200 and leave out the shape.",
      rules: {
        eslint:
          "@darraghor/nestjs-typed/api-method-should-specify-api-response",
      },
      title: "An endpoint with no documented response",
    },
    {
      body: "`new UsersService()` in a class skips Nest’s container, so nothing can replace it in a test.",
      rules: {
        eslint: "@darraghor/nestjs-typed/use-dependency-injection",
      },
      title: "A service built with `new`",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "NestJS 12.7",
  },
  example: {
    code: `import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { IsNumber, IsOptional } from "class-validator";

import { UsersService } from "./users.service";

export class CreateUserDto {
  name: string;

  @IsOptional()
  @IsNumber()
  age: number;

  tags: string[];
}

@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get("/:userId")
  findOne(@Param("id") id: any) {
    return this.usersService.findOne(id);
  }

  @Post()
  async create(@Body() user: CreateUserDto) {
    return this.usersService.create(user);
  }
}
`,
    dependencies: ["@nestjs/common", "class-validator", "@nestjs/swagger"],
    lang: "ts",
    path: "src/users/users.controller.ts",
    presets: ["nestjs"],
    support: {
      "src/users/users.service.ts": `export class UsersService {
  public readonly create = (user: unknown): unknown => user;
}
`,
    },
  },
  faqs: [
    {
      answer:
        "New Nest projects come with Oxlint and Prettier, and Ultracite’s Oxlint preset works with them. It has no rules for Nest’s decorators, though. If you want those checked, that takes ESLint and `eslint-plugin-nestjs-typed`.",
      question: "Nest’s starter uses Oxlint. Why ESLint?",
    },
    {
      answer:
        "Nest reads constructor and parameter types at runtime to inject providers and validate bodies. `import type` erases them. Nest’s docs warn against it for DTOs, so the preset turns `consistent-type-imports` off in all three linters.",
      question: "Why isn’t import type enforced?",
    },
    {
      answer:
        "Turn off the rules that start with `api-`, except `api-methods-should-be-guarded`, and `controllers-should-supply-api-tags`. They only make sense when you generate docs from your decorators.",
      question: "What if I don’t use Swagger?",
    },
    {
      answer:
        "Not through Ultracite, which runs one linter for a project. `init --linter eslint` moves you over: it writes `eslint.config.mjs` with the same core rules, so most of what Oxlint reported still is.",
      question: "Can I run it next to Oxlint?",
    },
  ],
  headline: "NestJS lint rules for your decorators",
  intro:
    "In Nest, a wrong string in a decorator compiles, and you find out from a request. ESLint has rules that check it first. Nest’s starter comes with Oxlint, which Ultracite supports too, but neither Oxlint nor Biome can see that mistake.",
  linters: {
    eslint: {
      headline: "ESLint for NestJS decorators",
      highlights: [
        {
          body: "TypeScript doesn’t check that a decorator’s string matches the route, or that a DTO is validated. Those are the gaps this plugin fills.",
          title: "What types can’t see",
        },
        {
          body: "To know that a service is missing from its module, a rule has to read the module as well. `injectable-should-be-provided` looks through your source for every `providers` list.",
          title: "It reads more than one file",
        },
        {
          body: "Three more rules need type information: DTO properties that are never marked optional or required, enum docs, and nested objects with no `@Type`. `init --type-aware` adds them.",
          title: "Three more with types",
        },
      ],
      intro:
        "{rules} rules from `eslint-plugin-nestjs-typed`. They check that params, validators, guards and providers match what they’re attached to.",
    },
  },
  metaDescription:
    "A strict ESLint flat config for NestJS: route params, DTO validation, guards, providers and Swagger decorators that TypeScript can’t check.",
  metaTitle: "ESLint config for NestJS: decorators and DTOs | Ultracite",
  reading: [
    {
      description:
        "What `import type` leaves out of the build, and when that breaks something.",
      href: "/research/type-imports",
      title: "Type-only imports",
    },
    {
      description: "Handlers that never await, and the rejections nobody sees.",
      href: "/research/floating-promises",
      title: "Floating promises",
    },
  ],
  related: ["drizzle", "jest", "angular"],
  sources: [
    {
      title: "NestJS: Validation",
      url: "https://docs.nestjs.com/techniques/validation",
    },
    {
      title: "NestJS: TypeScript starter",
      url: "https://github.com/nestjs/typescript-starter",
    },
    {
      title: "eslint-plugin-nestjs-typed",
      url: "https://github.com/darraghoriordan/eslint-plugin-nestjs-typed",
    },
  ],
};
