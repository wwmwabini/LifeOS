"""DRF serializers for authentication and user profile endpoints."""

from django.contrib.auth import authenticate, password_validation
from rest_framework import serializers

from .models import User


class UserSerializer(serializers.ModelSerializer):
    """Public representation of an authenticated user."""

    signed_in_at = serializers.DateTimeField(
        source='last_login',
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = User
        fields = ('id', 'email', 'name', 'date_joined', 'signed_in_at')
        read_only_fields = ('id', 'email', 'date_joined', 'signed_in_at')


class UserUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating mutable user profile fields."""

    class Meta:
        model = User
        fields = ('name',)

    def validate_name(self, value: str) -> str:
        """Ensure display name is non-empty after stripping whitespace."""
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Name cannot be blank.')
        return cleaned


class RegisterSerializer(serializers.Serializer):
    """Validate and create a new user account."""

    email = serializers.EmailField(max_length=255)
    name = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=True,
        default='',
    )
    password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )
    password_confirm = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        style={'input_type': 'password'},
    )

    def validate_email(self, value: str) -> str:
        """Normalize and enforce uniqueness on email addresses."""
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError(
                'An account with this email already exists.'
            )
        return normalized

    def validate(self, attrs: dict) -> dict:
        """Verify password strength and optional confirmation match."""
        password = attrs['password']
        confirm = attrs.get('password_confirm', '')
        if confirm and password != confirm:
            raise serializers.ValidationError(
                {'password_confirm': 'Passwords do not match.'}
            )
        password_validation.validate_password(password)
        return attrs

    def create(self, validated_data: dict) -> User:
        """Persist the newly registered user."""
        validated_data.pop('password_confirm', None)
        return User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            name=validated_data.get('name', ''),
        )


class LoginSerializer(serializers.Serializer):
    """Validate email and password credentials."""

    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        style={'input_type': 'password'},
    )

    def validate(self, attrs: dict) -> dict:
        """Authenticate credentials against the database."""
        email = attrs['email'].strip().lower()
        password = attrs['password']
        user = authenticate(
            request=self.context.get('request'),
            username=email,
            password=password,
        )
        if not user:
            raise serializers.ValidationError(
                'Invalid email or password.',
                code='authorization',
            )
        if not user.is_active:
            raise serializers.ValidationError(
                'This account has been deactivated.',
                code='authorization',
            )
        attrs['user'] = user
        return attrs


class LogoutSerializer(serializers.Serializer):
    """Accept a refresh token to blacklist on logout."""

    refresh = serializers.CharField()
