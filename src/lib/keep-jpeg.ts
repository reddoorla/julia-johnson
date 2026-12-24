/** Case-study photos that stay JPEG, by file name in their Prismic URL.
 *
 *  AVIF smooths the film grain off a plain wall or sky, and the operator chose
 *  AVIF for the case-study photos with JPEG kept for the ones it harms
 *  (reddoor-workspace decisions/2026-12-24-1653-r11-julia-avif-grain-for-weight.md).
 *  A photo is here because `pnpm check:photos` measured a loss, or because its
 *  AVIF is no lighter; one just short of either line is here too, so the check
 *  does not flip from night to night. nightly.yml runs the check and opens an
 *  issue naming a photo that belongs here and is missing. An upload gets a new
 *  name, so a replaced photo is measured afresh, and its old line can go. */
export const KEEP_JPEG: ReadonlySet<string> = new Set([
  // Loses grain, or nearly.
  "J0HEwK1WUyUO2U4O_jj-adidab-00.jpg",
  "kqjri0PftbjjSmRC_jj-adidab-03.jpg",
  "n0Qpje2Bfu8VVscv_jj-adidab-05.jpg",
  "AKLQwPOo1IVLku3H_jj-amazon-mgm-studios-13.jpg",
  "LdoT9uzacAF2vN_U_jj-borderlands-01.jpg",
  "hOaSFgxmt6q9pEr__jj-borderlands-02.jpg",
  "hueiGksb1223KxKY_jj-borderlands-03.jpg",
  "j7TMNHYkLpDYLt7S_jj-borderlands-04.jpg",
  "DuftdKlcuzXHxEBZ_jj-borderlands-09.jpg",
  "2WNpUbIDbL46SN1d_jj-borderlands-11.jpg",
  "oNeDAWOxJUCK84_1_jj-borderlands-12.jpg",
  "N2FtOB-lfEyxcErF_jj-borderlands-14.jpg",
  "EfTWZXVom3Dzt1z3_jj-borderlands-17.jpg",
  "lSXMp7ksgry66tuF_jj-ho2k-03.jpg",
  "ABKuwwmtk8dN0Pwd_jj-ho2k-04.jpg",
  "KwYngJwB1AL2fYKv_jj-ho2k-05.jpg",
  "cWwz1uvtaucVnQLz_jj-ho2k-08.jpg",
  "pco40iC4vNXdYMWq_jj-nba-2k-mart-00.jpg",
  "rxYYIT7sKP5hh9Nt_jj-nba-2k-mart-02.jpg",
  "lKJ4sxEZEAqOXIhv_jj-nba-2k-mart-05.jpg",
  "5V9sZp9_KL9V1DQL_jj-nba-2k-mart-06.jpg",
  "CvGBcsxwfYAAa4gQ_jj-producing-00.jpg",
  "Q7iOjWIWMtvS2J6N_jj-producing-06.jpg",
  // No lighter as AVIF, or barely.
  "OgtNP25myMNVHGCo_jj-adidab-01.jpg",
  "9f_XKtmTx58hJTj7_jj-adidab-02.jpg",
  "c2rn50gGUh5kjbIW_jj-adidab-04.jpg",
  "QoqGXpeC6bgJzDaa_jj-adidab-06.jpg",
  "D5hacGlz4T2N8BDX_jj-adidab-07.jpg",
  "Yt0LGAbe6PTPrWMQ_jj-adidab-08.jpg",
  "YDU7CSqTd1OYldIu_jj-adidab-09.jpg",
  "SQRjiX5ZJEGRsQB6_jj-adidab-11.jpg",
  "dzkPTaB9Gvnbip6p_jj-amazon-mgm-studios-11.jpg",
  "m0kslE_JWDMEhsa6_jj-amazon-mgm-studios-21.jpg",
  "YUx2NqHDEdTDfRCp_jj-borderlands-13.jpg",
]);

/** A photo's name in KEEP_JPEG: the last part of its URL's path. */
export const photoId = (url: string): string => url.split("?")[0].split("/").pop() ?? "";
