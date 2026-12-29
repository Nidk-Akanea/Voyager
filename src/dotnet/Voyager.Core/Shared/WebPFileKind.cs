namespace Voyager.Core.Shared;

/// <summary>What a file that should be a WebP image turns out to be (<see cref="WebPFile"/>).</summary>
public enum WebPFileKind
{
    /// <summary>Not a WebP file, or one that is cut or damaged.</summary>
    NotAnImage,

    /// <summary>
    /// A WebP file with more than one still image needs, such as where and when a photo was taken, or an animation.
    /// </summary>
    HiddenData,

    /// <summary>One still image, and nothing else.</summary>
    Image,
}
