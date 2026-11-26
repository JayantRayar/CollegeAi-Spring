package com.collegeai.backend.service;

import com.collegeai.backend.exception.DocumentUploadException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.*;
import java.util.Set;

/**
 * Downloads PDF files securely from approved HTTPS sources with SSRF protection,
 * connection timeouts, and streaming buffer limits to prevent memory exhaustion.
 */
@Service
public class PdfDownloadService {

    private static final Logger logger = LoggerFactory.getLogger(PdfDownloadService.class);

    private static final int CONNECT_TIMEOUT_MS = 5000;
    private static final int READ_TIMEOUT_MS = 10000;
    private static final int MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB limit

    private static final Set<String> ALLOWED_SCHEMES = Set.of("https", "http");

    /**
     * Downloads a PDF from the given URL securely with SSRF validation.
     *
     * @param fileUrl URL of the PDF
     * @return PDF contents as byte array
     */
    public byte[] downloadPdf(String fileUrl) throws IOException {
        if (fileUrl == null || fileUrl.isBlank()) {
            throw new IllegalArgumentException("PDF URL cannot be null or empty.");
        }

        URI uri;
        try {
            uri = URI.create(fileUrl.trim());
        } catch (IllegalArgumentException e) {
            throw new DocumentUploadException("Invalid PDF URL format: " + e.getMessage());
        }

        validateUrlForSsrf(uri);

        URL url = uri.toURL();
        URLConnection connection = url.openConnection();
        connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
        connection.setReadTimeout(READ_TIMEOUT_MS);

        if (connection instanceof HttpURLConnection httpConn) {
            httpConn.setInstanceFollowRedirects(false); // Prevent redirect-based SSRF bypass
        }

        try (InputStream inputStream = connection.getInputStream();
             ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {

            byte[] data = new byte[8192];
            int totalBytesRead = 0;
            int nRead;

            while ((nRead = inputStream.read(data, 0, data.length)) != -1) {
                totalBytesRead += nRead;
                if (totalBytesRead > MAX_FILE_SIZE_BYTES) {
                    throw new DocumentUploadException(
                            "PDF exceeds maximum allowable download size of " +
                            (MAX_FILE_SIZE_BYTES / (1024 * 1024)) + " MB."
                    );
                }
                buffer.write(data, 0, nRead);
            }

            buffer.flush();
            return buffer.toByteArray();
        }
    }

    /**
     * Validates that the URI scheme is acceptable and the destination host does not
     * resolve to private, loopback, or metadata addresses (SSRF defense).
     */
    private void validateUrlForSsrf(URI uri) {
        String scheme = uri.getScheme();
        if (scheme == null || !ALLOWED_SCHEMES.contains(scheme.toLowerCase())) {
            throw new SecurityException("Unsupported URI scheme for document download: " + scheme);
        }

        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new SecurityException("Missing host in document download URL.");
        }

        // Prevent loopback and metadata hostname strings
        String lowerHost = host.toLowerCase();
        if (lowerHost.equals("localhost") ||
            lowerHost.endsWith(".localhost") ||
            lowerHost.endsWith(".local") ||
            lowerHost.equals("metadata.google.internal") ||
            lowerHost.contains("169.254.169.254")) {
            throw new SecurityException("Access to internal host is strictly forbidden: " + host);
        }

        try {
            InetAddress[] addresses = InetAddress.getAllByName(host);
            for (InetAddress addr : addresses) {
                if (addr.isLoopbackAddress() ||
                    addr.isLinkLocalAddress() ||
                    addr.isSiteLocalAddress() ||
                    addr.isMulticastAddress() ||
                    isReservedOrMetadataAddress(addr)) {
                    logger.warn("SSRF attempt blocked for host {} resolving to {}", host, addr.getHostAddress());
                    throw new SecurityException("Access to internal or private IP addresses is forbidden: " + addr.getHostAddress());
                }
            }
        } catch (UnknownHostException e) {
            throw new DocumentUploadException("Unable to resolve host for download: " + host);
        }
    }

    private boolean isReservedOrMetadataAddress(InetAddress addr) {
        byte[] bytes = addr.getAddress();
        // Check for 169.254.x.x (IPv4 link-local/cloud metadata)
        if (bytes.length == 4) {
            int b0 = bytes[0] & 0xFF;
            int b1 = bytes[1] & 0xFF;
            if (b0 == 169 && b1 == 254) return true; // Link local / AWS / GCP / Azure metadata
            if (b0 == 127) return true;              // 127.0.0.0/8
            if (b0 == 10) return true;               // 10.0.0.0/8
            if (b0 == 172 && (b1 >= 16 && b1 <= 31)) return true; // 172.16.0.0/12
            if (b0 == 192 && b1 == 168) return true; // 192.168.0.0/16
            if (b0 == 0) return true;                // 0.0.0.0/8
        }
        return false;
    }
}
