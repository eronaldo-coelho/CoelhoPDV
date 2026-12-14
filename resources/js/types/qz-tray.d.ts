declare module 'qz-tray' {
    interface QzPrinters {
        find(): Promise<string[]>;
    }

    interface QzConnectionInfo {
        host: string;
        port: number;
    }

    interface QzWebsocket {
        connect(options?: {
            host?: string | string[];
            usingSecure?: boolean;
            port?: {
                secure?: number[];
                insecure?: number[];
            };
            retries?: number;
            delay?: number;
        }): Promise<void>;
        isActive(): boolean;
        disconnect(): Promise<void>;
        getConnectionInfo(): QzConnectionInfo;
    }

    interface QzSecurity {
        setCertificatePromise(
            handler: (resolve: (certificate: string) => void, reject: (error: unknown) => void) => void,
            options?: { rejectOnFailure?: boolean },
        ): void;
        setSignatureAlgorithm(algorithm: 'SHA1' | 'SHA256' | 'SHA512'): void;
        setSignaturePromise(
            factory: (request: string) => (resolve: (signature: string) => void, reject: (error: unknown) => void) => void,
        ): void;
    }

    interface QzConfig {
        setPrinter(printer: string | { name: string }): void;
    }

    interface QzConfigs {
        create(printer: string | { name: string }, options?: { encoding?: string }): QzConfig;
    }

    interface QzTray {
        printers: QzPrinters;
        websocket: QzWebsocket;
        configs: QzConfigs;
        security: QzSecurity;
        print(config: QzConfig, data: unknown[]): Promise<void>;
    }

    const qz: QzTray;

    export default qz;
}