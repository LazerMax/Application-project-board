package org.example.services;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

@Service
public class MetricsService {

    private final MeterRegistry meterRegistry;
    private final Counter projectCreatedCounter;
    private final Counter bookingInitiatedCounter;
    private final Counter bookingConfirmedCounter;
    private final Counter notificationSentCounter;
    private final Timer bookingProcessTimer;

    public MetricsService(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;

        this.projectCreatedCounter = Counter.builder("projects.created.total")
                .description("Total number of projects created")
                .tag("type", "project")
                .register(meterRegistry);

        this.bookingInitiatedCounter = Counter.builder("bookings.initiated.total")
                .description("Total number of bookings initiated")
                .tag("type", "booking")
                .register(meterRegistry);

        this.bookingConfirmedCounter = Counter.builder("bookings.confirmed.total")
                .description("Total number of bookings confirmed")
                .tag("type", "booking")
                .register(meterRegistry);

        this.notificationSentCounter = Counter.builder("notifications.sent.total")
                .description("Total number of notifications sent")
                .tag("type", "notification")
                .register(meterRegistry);

        this.bookingProcessTimer = Timer.builder("booking.process.time")
                .description("Time taken to complete booking process")
                .register(meterRegistry);
    }

    public void incrementProjectCreated() {
        projectCreatedCounter.increment();
    }

    public void incrementBookingInitiated() {
        bookingInitiatedCounter.increment();
    }

    public void incrementBookingConfirmed() {
        bookingConfirmedCounter.increment();
    }

    public void incrementNotificationSent(String type) {
        Counter.builder("notifications.sent." + type + ".total")
                .description("Total number of " + type + " notifications sent")
                .register(meterRegistry)
                .increment();
        notificationSentCounter.increment();
    }

    public void recordBookingProcessTime(long millis) {
        bookingProcessTimer.record(millis, TimeUnit.MILLISECONDS);
    }

    public void recordActiveUsers(String role, int count) {
        meterRegistry.gauge("users.active." + role, count);
    }

    public void recordProjectsByStatus(String status, int count) {
        meterRegistry.gauge("projects.status." + status, count);
    }
}