import axios from 'axios'
import OpenAI from 'openai'
import path from 'path'
import type { Game } from '../shared/types'

function cleanFilename(filePath: string): string {
  const base = path.basename(filePath, path.extname(filePath))
  return base
    .replace(/\[.*?\]/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[_\-\.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function identifyGame(filePath: string, openaiKey: string): Promise<string> {
  const cleaned = cleanFilename(filePath)
  if (!openaiKey) return cleaned

  try {
    const client = new OpenAI({ apiKey: openaiKey })
    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: `What video game is this file referring to: "${cleaned}"? Reply with ONLY the full official game title, nothing else. If you're not sure, reply with the cleaned filename as-is.`,
        },
      ],
      max_tokens: 50,
    })
    return response.choices[0]?.message?.content?.trim() || cleaned
  } catch {
    return cleaned
  }
}

export async function fetchRawgData(
  gameName: string,
  rawgKey: string
): Promise<Partial<Game> | null> {
  if (!rawgKey) return null
  try {
    const searchRes = await axios.get('https://api.rawg.io/api/games', {
      params: { key: rawgKey, search: gameName, page_size: 1 },
    })
    const results = searchRes.data?.results
    if (!results?.length) return null

    const game = results[0]
    const detailRes = await axios.get(`https://api.rawg.io/api/games/${game.id}`, {
      params: { key: rawgKey },
    })
    const detail = detailRes.data

    const screenshotsRes = await axios.get(
      `https://api.rawg.io/api/games/${game.id}/screenshots`,
      { params: { key: rawgKey, page_size: 8 } }
    )
    const screenshots: string[] = (screenshotsRes.data?.results || []).map(
      (s: { image: string }) => s.image
    )

    return {
      name: detail.name || gameName,
      coverUrl: detail.background_image || null,
      backgroundUrl: detail.background_image_additional || detail.background_image || null,
      screenshots,
      description: detail.description_raw || null,
      genres: (detail.genres || []).map((g: { name: string }) => g.name),
      releaseYear: detail.released ? new Date(detail.released).getFullYear() : null,
      metacritic: detail.metacritic || null,
      platform: (detail.platforms || [])
        .map((p: { platform: { name: string } }) => p.platform.name)
        .slice(0, 3)
        .join(', ') || null,
    }
  } catch {
    return null
  }
}

export async function findYoutubeTrailer(
  gameName: string,
  youtubeKey: string
): Promise<{ videoId: string | null; searchQuery: string }> {
  const searchQuery = `${gameName} official trailer`
  if (!youtubeKey) return { videoId: null, searchQuery }

  try {
    const res = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        key: youtubeKey,
        q: searchQuery,
        part: 'snippet',
        type: 'video',
        maxResults: 1,
      },
    })
    const videoId = res.data?.items?.[0]?.id?.videoId || null
    return { videoId, searchQuery }
  } catch {
    return { videoId: null, searchQuery }
  }
}
