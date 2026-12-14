using Microsoft.UI.Xaml.Controls;
using RemixR3.App.ViewModels;

namespace RemixR3.App.Controls;

public sealed partial class ComparePanel : UserControl
{
    public ImageGridViewModel ViewModel { get; }

    public ComparePanel(ImageGridViewModel viewModel)
    {
        InitializeComponent();
        ViewModel = viewModel;
    }
}
