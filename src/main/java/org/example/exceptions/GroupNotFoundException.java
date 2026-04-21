package org.example.exceptions;

public class GroupNotFoundException extends RuntimeException {
    public GroupNotFoundException(String groupName) {
        super("Group '" + groupName + "' not found");
    }
}