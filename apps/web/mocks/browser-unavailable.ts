type UnavailableWorker = { start: (options: object) => Promise<unknown> };

export const worker: UnavailableWorker = {
  start: () => Promise.reject(new Error("시연용 서버는 브라우저에서만 켤 수 있어요")),
};
