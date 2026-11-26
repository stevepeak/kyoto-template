import { getDb } from '@/lib/db'
import { receiveSampleUpload } from '@/lib/sample-uploads'

/**
 * Uploads a sample's WAV to a link from the app MCP's `create_sample`:
 * `curl -T sample.wav <url>`. The signed token is the credential.
 */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params
  return await receiveSampleUpload({ req, token, db: getDb() })
}
