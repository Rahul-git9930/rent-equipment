let instance;
export const setRealtimeServer = (io) => { instance = io; };
export const getRealtimeServer = () => instance;
