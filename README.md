# pi-baseten-provider

Baseten provider for [pi](https://github.com/badlogic/pi-mono).

Registers Baseten models via the [models.dev](https://models.dev) registry so they appear in `/model` selection within pi.

## Setup

1. Install the package:
   ```bash
   pi install https://github.com/lulucatdev/pi-baseten-provider.git
   ```

2. Log in with your Baseten API key:
   ```bash
   pi /login baseten
   ```

3. Select a Baseten model via `/model`.

## Models

Models are fetched dynamically from [models.dev](https://models.dev). Popular Baseten-hosted models include:

- `moonshotai/Kimi-K2.6`
- `moonshotai/Kimi-K2.5`
- `zai-org/GLM-5`
- `deepseek-ai/DeepSeek-V3.1`
- `nvidia/Nemotron-120B-A12B`

## API

Baseten exposes an OpenAI-compatible chat completions endpoint at `https://inference.baseten.co/v1`.
