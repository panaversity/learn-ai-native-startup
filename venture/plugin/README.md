# CloseBook

CloseBook helps a small shop close its books each month. An AI prepares the month, and a qualified accountant checks and signs it. This plugin puts it into your AI app: you ask how far a month is, answer the open questions, and start a new month, in your own words.

## What you need

- A CloseBook account, with a shop you belong to. Your role there decides what you see here.
- Your shop's CloseBook address, which ends in `/mcp`. The plugin asks for it once.

## What is in it

| Part | What it does |
| --- | --- |
| `/closebook:close-status` | How far a month is, and what holds it up |
| `/closebook:open-questions` | Goes through what CloseBook must know from you, one question at a time |
| `/closebook:start-month` | Starts the close of a month, after you said yes |
| The skill `working-with-closebook` | Tells the app how to use CloseBook well |
| The connector `closebook` | The way to your shop's books, after you signed in |

## What it sends, and where

The plugin runs no program on your computer and has no hooks. It talks to one place: the CloseBook address you gave. What your app sends there is what a tool needs, such as a month or your answer. What comes back is read by your AI app, whose own terms apply. You sign in on CloseBook's page, and no password or key is kept in the plugin.

## What it never does

It moves no money. It asks for no card: a plan is bought on CloseBook's own site. It signs no month without an accountant who allowed it.

## What it costs

The plugin is free. CloseBook starts new work only for a shop with a plan or in its free time. Reading your books stays possible afterwards.
