# Content AI Navigator

I am providing an existing ContentNaija AI SaaS application as a ZIP.

IMPORTANT: DO NOT MODIFY THE CODE YET.

First, fully inspect and understand the existing codebase.

This is a TanStack Start + React + TypeScript + Supabase application.

The existing application contains:

- authentication

- onboarding

- dashboard

- brands

- history

- analytics

- scheduling

- teams/workspaces

- WhatsApp generators

- Instagram generator

- flyer generator

- calendar generator

- image generator

- pricing

- payment callback

- Supabase database integration

- existing AI generation infrastructure

- existing Paystack infrastructure

I want to preserve the existing application and its UI.

However, TWO systems will eventually be completely replaced:

1. The AI generation engine

2. The Paystack payment/billing system

Do not implement those replacements yet.

First inspect the entire project and produce a concise architecture report containing:

1. Application entry points

2. Routing architecture

3. Authentication architecture

4. Supabase architecture

5. Database tables and relevant migrations

6. All AI generator server functions

7. All AI generation client call sites

8. Current Gemini implementation

9. Current Paystack implementation

10. Pricing/plan definitions

11. Generation credit/quota implementation

12. Existing error handling

13. Existing environment variables referenced by the code

14. Which files must be preserved

15. Which files should eventually be replaced for the new generation engine

16. Which files should eventually be replaced for the new Paystack system

Do not redesign anything.

Do not modify the UI.

Do not delete existing features.

Do not modify Supabase.

Do not create database migrations.

Do not install unnecessary dependencies.

Do not implement anything yet.

After the inspection, wait for my next instruction.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/af7027dc-e38a-4292-a561-7f73a909b728).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
