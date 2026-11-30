import net from "node:net";

export interface ForwardRule {
  listenHost: "127.0.0.1" | "::1";
  listenPort: number;
  targetHost: string;
  targetPort: number;
}

interface Forwarder {
  server: net.Server;
  sockets: Set<net.Socket>;
}

export function stackForwards(): readonly ForwardRule[] {
  return [
    {
      listenHost: "127.0.0.1",
      listenPort: 8080,
      targetHost: "ursitoare",
      targetPort: 8080,
    },
    {
      listenHost: "127.0.0.1",
      listenPort: 8180,
      targetHost: "keycloak",
      targetPort: 8080,
    },
  ];
}

function listen(server: net.Server, rule: ForwardRule): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const onError = (error: Error): void => {
      server.off("listening", onListening);
      reject(error);
    };
    const onListening = (): void => {
      server.off("error", onError);
      const address = server.address();
      if (address === null || typeof address === "string") {
        reject(new Error("the forwarder has no bound port"));
        return;
      }
      resolve(address.port);
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(rule.listenPort, rule.listenHost);
  });
}

function closeForwarder(forwarder: Forwarder): Promise<void> {
  for (const socket of forwarder.sockets) {
    socket.destroy();
  }
  forwarder.sockets.clear();
  return new Promise<void>((resolve) => {
    if (!forwarder.server.listening) {
      resolve();
      return;
    }
    forwarder.server.close(() => {
      resolve();
    });
  });
}

export async function startForwarders(
  rules: readonly ForwardRule[],
): Promise<{ ports: readonly number[]; close(): Promise<void> }> {
  const forwarders: Forwarder[] = [];
  const ports: number[] = [];

  const closeAll = async (): Promise<void> => {
    const open = forwarders.splice(0, forwarders.length);
    await Promise.all(open.map((forwarder) => closeForwarder(forwarder)));
  };

  try {
    for (const rule of rules) {
      const sockets = new Set<net.Socket>();
      const server = net.createServer((client) => {
        sockets.add(client);
        const upstream = net.connect({
          host: rule.targetHost,
          port: rule.targetPort,
        });
        sockets.add(upstream);
        const drop = (): void => {
          client.destroy();
          upstream.destroy();
        };
        client.on("close", () => {
          sockets.delete(client);
        });
        upstream.on("close", () => {
          sockets.delete(upstream);
        });
        client.on("error", drop);
        upstream.on("error", drop);
        client.pipe(upstream);
        upstream.pipe(client);
      });
      forwarders.push({ server, sockets });
      ports.push(await listen(server, rule));
    }
  } catch (error) {
    await closeAll();
    throw error;
  }

  return {
    ports,
    close: async (): Promise<void> => {
      await closeAll();
    },
  };
}
