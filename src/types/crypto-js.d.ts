declare module "crypto-js" {
  type WordArray = {
    toString(encoder?: unknown): string;
  };

  const cryptoJs: {
    HmacSHA256(message: string, secret: string): WordArray;
    enc: {
      Hex: unknown;
    };
  };
  export default cryptoJs;
}
