/* mbedTLS 3.6 user config for the XP launcher (MBEDTLS_USER_CONFIG_FILE, applied after the default config).
   TLS 1.2 client only; entropy from RtlGenRandom (BCryptGenRandom needs Vista); our own Winsock I/O; no files. */
#undef MBEDTLS_SSL_PROTO_TLS1_3
#undef MBEDTLS_SSL_TLS1_3_COMPATIBILITY_MODE
#undef MBEDTLS_SSL_SRV_C
#undef MBEDTLS_SSL_DTLS_HELLO_VERIFY
#undef MBEDTLS_SSL_DTLS_CLIENT_PORT_REUSE
#undef MBEDTLS_SSL_DTLS_ANTI_REPLAY
#undef MBEDTLS_SSL_COOKIE_C
#undef MBEDTLS_SSL_TICKET_C
#undef MBEDTLS_SSL_CACHE_C
#undef MBEDTLS_NET_C
#undef MBEDTLS_TIMING_C
#undef MBEDTLS_PSA_ITS_FILE_C
#undef MBEDTLS_PSA_CRYPTO_STORAGE_C
#undef MBEDTLS_FS_IO
#undef MBEDTLS_SELF_TEST
#define MBEDTLS_NO_PLATFORM_ENTROPY
#define MBEDTLS_ENTROPY_HARDWARE_ALT
/* XP's msvcrt.dll has no gmtime_s: ours (xp_tls.c) uses gmtime, which msvcrt keeps per thread */
#define MBEDTLS_PLATFORM_GMTIME_R_ALT
/* mingw's own (conforming) snprintf instead of msvcrt's _vsnprintf_s, which XP's msvcrt.dll does not export */
#define MBEDTLS_PLATFORM_STD_SNPRINTF snprintf
#define MBEDTLS_PLATFORM_STD_VSNPRINTF vsnprintf
