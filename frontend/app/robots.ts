import type { MetadataRoute } from "next";

/** 검색엔진 안내. API와 개인 결과 화면은 수집하지 않게 한다. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/ko/result/", "/en/result/", "/ko/diagnosis", "/en/diagnosis"],
    },
  };
}
