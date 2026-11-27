import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as crypto from 'crypto';

/**
 * Passerelle SAP Event Mesh (Architecture EDA).
 * - Publie les événements asynchrones :
 *   1. CreateSalesOrder_In (création ordre de vente SAP dès confirmation bon d'enlèvement)
 *   2. SafirCommerce.Order.TransportRequired (passerelle vers Safir Transport)
 * - Supporte le mode LIVE (SAP Event Mesh REST API OAuth2) et le mode MOCK (journalisé en DB).
 */
@Injectable()
export class EventMeshService {
  private readonly logger = new Logger(EventMeshService.name);

  constructor(private readonly prisma: PrismaService) {}

  async publish(topic: string, eventType: string, payload: Record<string, unknown>) {
    const mode = process.env.SAP_EVENT_MESH_MODE || 'MOCK';
    const eventId = `evt_${crypto.randomUUID().slice(0, 12)}`;
    const envelope = {
      eventId,
      eventType,
      topic,
      source: 'safir-commerce',
      timestamp: new Date().toISOString(),
      data: payload,
    };

    let status = 'PUBLISHED';

    if (mode === 'LIVE' && process.env.SAP_EVENT_MESH_REST_URL) {
      try {
        const token = await this.fetchOAuthToken();
        const namespace = process.env.SAP_EVENT_MESH_NAMESPACE || 'safir/commerce/v1';
        const url = `${process.env.SAP_EVENT_MESH_REST_URL}/messagingrest/v1/topics/${encodeURIComponent(
          `${namespace}/${topic}`,
        )}/messages`;

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-qos': '1',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(envelope),
        });

        if (!res.ok) {
          throw new Error(`SAP Event Mesh HTTP ${res.status}`);
        }
      } catch (err: any) {
        this.logger.error(`Échec publication SAP Event Mesh LIVE (${topic}): ${err.message}`);
        status = 'FAILED';
      }
    } else {
      this.logger.log(`[SAP Event Mesh MOCK] Topic=${topic} | Event=${eventType} | ID=${eventId}`);
    }

    const record = await this.prisma.eventMeshMessage.create({
      data: {
        topic,
        eventType,
        source: 'safir-commerce',
        status,
        payloadJson: JSON.stringify(envelope),
      },
    });

    return { eventId, record, envelope };
  }

  private async fetchOAuthToken(): Promise<string> {
    const tokenUrl = process.env.SAP_EVENT_MESH_OAUTH_TOKEN_URL;
    const clientId = process.env.SAP_EVENT_MESH_CLIENT_ID;
    const clientSecret = process.env.SAP_EVENT_MESH_CLIENT_SECRET;
    if (!tokenUrl || !clientId || !clientSecret) {
      throw new Error('Identifiants OAuth2 SAP Event Mesh manquants');
    }
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch(`${tokenUrl}?grant_type=client_credentials`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}` },
    });
    const json = (await res.json()) as { access_token: string };
    return json.access_token;
  }

  async listRecentEvents(limit = 30) {
    const rows = await this.prisma.eventMeshMessage.findMany({
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
    return rows.map((r) => ({
      ...r,
      payload: JSON.parse(r.payloadJson),
    }));
  }
}
