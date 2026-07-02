import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client!: Redis;
  private subscriber!: Redis;
  private readonly scriptShas = new Map<string, string>();
  private keyPrefix!: string;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const host = this.configService.get<string>('redis.host', 'localhost');
    const port = this.configService.get<number>('redis.port', 6379);
    const password = this.configService.get<string>('redis.password');
    const db = this.configService.get<number>('redis.db', 0);
    this.keyPrefix = this.configService.get<string>('redis.keyPrefix', 'ra:');

    const connectionOptions = {
      host,
      port,
      password: password || undefined,
      db,
      retryStrategy: (times: number) => Math.min(times * 100, 3000),
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    };

    this.client = new Redis(connectionOptions);
    this.subscriber = new Redis(connectionOptions);

    this.client.on('error', (err) => this.logger.error('Redis client error', err.message));
    this.client.on('connect', () => this.logger.log('Redis client connected'));
    this.subscriber.on('error', (err) => this.logger.error('Redis subscriber error', err.message));

    await this.loadLuaScripts();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.quit();
    await this.subscriber?.quit();
    this.logger.log('Redis connections closed');
  }

  getClient(): Redis {
    return this.client;
  }

  getSubscriber(): Redis {
    return this.subscriber;
  }

  prefixKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  // --- Lua Script execution ---
  async evalScript(scriptName: string, keys: string[], args: string[]): Promise<unknown> {
    const sha = this.scriptShas.get(scriptName);
    if (!sha) {
      throw new Error(`Lua script not loaded: ${scriptName}`);
    }

    const prefixedKeys = keys.map((k) => this.prefixKey(k));

    try {
      return await this.client.evalsha(sha, prefixedKeys.length, ...prefixedKeys, ...args);
    } catch (error: unknown) {
      const err = error as Error;
      if (err.message?.includes('NOSCRIPT')) {
        this.logger.warn(`Script ${scriptName} not cached, reloading...`);
        await this.loadLuaScripts();
        const reloadedSha = this.scriptShas.get(scriptName);
        if (reloadedSha) {
          return await this.client.evalsha(
            reloadedSha,
            prefixedKeys.length,
            ...prefixedKeys,
            ...args,
          );
        }
      }
      throw error;
    }
  }

  // --- GEO operations ---
  async geoAdd(key: string, longitude: number, latitude: number, member: string): Promise<number> {
    return this.client.geoadd(this.prefixKey(key), longitude, latitude, member);
  }

  async geoRemove(key: string, member: string): Promise<number> {
    return this.client.zrem(this.prefixKey(key), member);
  }

  async geoSearch(
    key: string,
    longitude: number,
    latitude: number,
    radiusKm: number,
    count: number,
  ): Promise<Array<{ member: string; distance: number; longitude: number; latitude: number }>> {
    const results = await this.client.georadius(
      this.prefixKey(key),
      longitude,
      latitude,
      radiusKm,
      'km',
      'WITHCOORD',
      'WITHDIST',
      'ASC',
      'COUNT',
      count,
    );

    if (!results || !Array.isArray(results)) return [];

    return (results as Array<[string, string, [string, string]]>).map((item) => ({
      member: item[0],
      distance: parseFloat(item[1]),
      longitude: parseFloat(item[2][0]),
      latitude: parseFloat(item[2][1]),
    }));
  }

  // --- Hash operations ---
  async hset(key: string, fields: Record<string, string>): Promise<number> {
    const entries = Object.entries(fields).flat();
    return this.client.hset(this.prefixKey(key), ...entries);
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.client.hget(this.prefixKey(key), field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(this.prefixKey(key));
  }

  // --- String operations ---
  async set(key: string, value: string, ttlSeconds?: number): Promise<'OK'> {
    if (ttlSeconds) {
      return this.client.set(this.prefixKey(key), value, 'EX', ttlSeconds);
    }
    return this.client.set(this.prefixKey(key), value);
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(this.prefixKey(key));
  }

  async setnx(key: string, value: string): Promise<number> {
    return this.client.setnx(this.prefixKey(key), value);
  }

  async del(...keys: string[]): Promise<number> {
    return this.client.del(...keys.map((k) => this.prefixKey(k)));
  }

  async expire(key: string, seconds: number): Promise<number> {
    return this.client.expire(this.prefixKey(key), seconds);
  }

  // --- Set operations ---
  async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client.sadd(this.prefixKey(key), ...members);
  }

  async sismember(key: string, member: string): Promise<number> {
    return this.client.sismember(this.prefixKey(key), member);
  }

  async smembers(key: string): Promise<string[]> {
    return this.client.smembers(this.prefixKey(key));
  }

  // --- Pub/Sub ---
  async publish(channel: string, message: string): Promise<number> {
    return this.client.publish(this.prefixKey(channel), message);
  }

  async subscribe(channel: string, handler: (message: string) => void): Promise<void> {
    const prefixedChannel = this.prefixKey(channel);
    await this.subscriber.subscribe(prefixedChannel);
    this.subscriber.on('message', (ch, msg) => {
      if (ch === prefixedChannel) {
        handler(msg);
      }
    });
  }

  // --- Health check ---
  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  // --- Private helpers ---
  private async loadLuaScripts(): Promise<void> {
    const possiblePaths = [
      path.join(__dirname, 'lua-scripts'),
      path.join(__dirname, '..', 'redis', 'lua-scripts'),
      path.join(process.cwd(), 'src', 'redis', 'lua-scripts'),
      path.join(process.cwd(), 'dist', 'src', 'redis', 'lua-scripts'),
    ];

    let scriptsDir: string | null = null;
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        scriptsDir = p;
        break;
      }
    }

    if (!scriptsDir) {
      this.logger.warn(`Lua scripts directory not found in any expected location`);
      return;
    }

    const files = fs.readdirSync(scriptsDir).filter((f) => f.endsWith('.lua'));

    for (const file of files) {
      const scriptName = file.replace('.lua', '');
      const scriptContent = fs.readFileSync(path.join(scriptsDir, file), 'utf-8');

      try {
        const sha = await this.client.script('LOAD', scriptContent) as string;
        this.scriptShas.set(scriptName, sha);
        this.logger.log(`Loaded Lua script: ${scriptName} (SHA: ${sha.substring(0, 8)}...)`);
      } catch (error: unknown) {
        const err = error as Error;
        this.logger.error(`Failed to load Lua script: ${scriptName}`, err.message);
      }
    }
  }
}
